class LegalResearcher {
    constructor() {
        this.csvData = [];
        this.phase1Results = [];
        this.phase2Results = [];
        this.currentPhase = null;
        this.currentIndex = 0;
        this.isRunning = false;
        this.isPaused = false;
        this.startTime = null;
        this.approvedSources = [];
        this.legalTerms = [];
        
        this.initializeData();
        this.setupEventListeners();
    }

    async initializeData() {
        // Load approved sources and legal terms
        try {
            const response1 = await fetch(chrome.runtime.getURL('approved_sources.txt'));
            const sourcesText = await response1.text();
            this.approvedSources = sourcesText.split('\n').filter(line => line.trim());
            
            const response2 = await fetch(chrome.runtime.getURL('legal_terms.csv'));
            const termsText = await response2.text();
            this.legalTerms = this.parseCSV(termsText).map(row => row.Term);
        } catch (error) {
            console.error('Error loading data files:', error);
        }
    }

    setupEventListeners() {
        document.getElementById('csvFile').addEventListener('change', (e) => this.handleFileUpload(e));
        document.getElementById('startBtn').addEventListener('click', () => this.startResearch());
        document.getElementById('pauseBtn').addEventListener('click', () => this.pauseResearch());
        document.getElementById('stopBtn').addEventListener('click', () => this.stopResearch());
        document.getElementById('downloadBtn').addEventListener('click', () => this.downloadResults());
    }

    parseCSV(text) {
        const lines = text.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
        const rows = [];
        
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',');
            const row = {};
            headers.forEach((header, index) => {
                row[header] = values[index] ? values[index].replace(/"/g, '').trim() : '';
            });
            rows.push(row);
        }
        return rows;
    }

    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                this.csvData = this.parseCSV(e.target.result);
                this.updateUI();
                document.getElementById('startBtn').disabled = false;
                document.getElementById('generalStatus').innerHTML = 
                    `<strong>Ready:</strong> ${this.csvData.length} cases loaded`;
            } catch (error) {
                this.updateStatus('generalStatus', 'Error parsing CSV file', 'error');
            }
        };
        reader.readAsText(file);
    }

    async startResearch() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.isPaused = false;
        this.startTime = new Date();
        this.currentIndex = 0;
        
        this.updateButtons();
        this.updateStatus('generalStatus', 'Starting Phase 1 research...', 'running');
        
        await this.runPhase1();
        
        if (this.isRunning) {
            this.updateStatus('generalStatus', 'Starting Phase 2 research...', 'running');
            await this.runPhase2();
        }
        
        this.completeResearch();
    }

    async runPhase1() {
        this.currentPhase = 'phase1';
        this.updatePhaseActive('phase1Section');
        
        for (let i = this.currentIndex; i < this.csvData.length; i++) {
            if (!this.isRunning || this.isPaused) break;
            
            this.currentIndex = i;
            const caseData = this.csvData[i];
            
            this.updateProgress('phase1', i, this.csvData.length);
            this.updateCurrentCase('phase1Current', caseData.name);
            this.updateStatus('phase1Status', `Searching: ${caseData.name}`, 'running');
            
            const result = await this.searchCase(caseData, 'phase1');
            this.phase1Results.push(result);
            
            // Small delay to prevent overwhelming search engines
            await this.delay(2000);
        }
        
        if (this.isRunning) {
            this.updateStatus('phase1Status', 'Phase 1 Complete', 'complete');
            this.updateProgress('phase1', this.csvData.length, this.csvData.length);
        }
    }

    async runPhase2() {
        this.currentPhase = 'phase2';
        this.updatePhaseActive('phase2Section');
        this.currentIndex = 0;
        
        for (let i = 0; i < this.csvData.length; i++) {
            if (!this.isRunning || this.isPaused) break;
            
            this.currentIndex = i;
            const caseData = this.csvData[i];
            
            this.updateProgress('phase2', i, this.csvData.length);
            this.updateCurrentCase('phase2Current', caseData.name);
            this.updateStatus('phase2Status', `Focused search: ${caseData.name}`, 'running');
            
            // Create focused Atkins query
            const focusedQuery = `${caseData.name} ${caseData.state} Atkins intellectual disability`;
            const modifiedCase = { ...caseData, query: focusedQuery };
            
            const result = await this.searchCase(modifiedCase, 'phase2');
            this.phase2Results.push(result);
            
            await this.delay(2000);
        }
        
        if (this.isRunning) {
            this.updateStatus('phase2Status', 'Phase 2 Complete', 'complete');
            this.updateProgress('phase2', this.csvData.length, this.csvData.length);
        }
    }

    async searchCase(caseData, phase) {
        try {
            // Simulate search process
            const searchResults = await this.performSearch(caseData.query);
            const analysis = await this.analyzeResults(searchResults, caseData);
            
            return {
                ...caseData,
                has_id_claim: analysis.hasIdClaim,
                details: analysis.details,
                source: analysis.sources,
                source_urls: analysis.sourceUrls,
                citations: analysis.citations,
                legal_terms_triggered: analysis.legalTermsTriggered,
                phase: phase
            };
        } catch (error) {
            console.error('Search error:', error);
            return {
                ...caseData,
                has_id_claim: 'Error - Search Failed',
                details: `Search error: ${error.message}`,
                source: '',
                source_urls: '',
                citations: '',
                legal_terms_triggered: '',
                phase: phase
            };
        }
    }

    async performSearch(query) {
        // Send message to content script to perform search
        return new Promise((resolve) => {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: 'performSearch',
                    query: query,
                    approvedSources: this.approvedSources
                }, (response) => {
                    resolve(response || []);
                });
            });
        });
    }

    async analyzeResults(searchResults, caseData) {
        const analysis = {
            hasIdClaim: 'No - No Claims Found',
            details: '',
            sources: '',
            sourceUrls: '',
            citations: '',
            legalTermsTriggered: ''
        };

        if (!searchResults || searchResults.length === 0) {
            return analysis;
        }

        const foundTerms = [];
        const citationCounter = 1;
        const sourceDetails = [];

        // Analyze each search result
        searchResults.forEach((result, index) => {
            const termMatches = this.findLegalTerms(result.content);
            if (termMatches.length > 0) {
                foundTerms.push(...termMatches);
                sourceDetails.push({
                    url: result.url,
                    title: result.title,
                    terms: termMatches
                });
            }
        });

        if (foundTerms.length > 0) {
            analysis.hasIdClaim = 'Yes - Claims Documented';
            analysis.details = this.generateDetails(foundTerms, sourceDetails, caseData);
            analysis.sources = this.generateSourceSummary(sourceDetails);
            analysis.sourceUrls = this.generateSourceUrls(sourceDetails);
            analysis.citations = this.generateCitations(sourceDetails);
            analysis.legalTermsTriggered = this.generateLegalTermsSummary(foundTerms);
        }

        return analysis;
    }

    findLegalTerms(content) {
        const foundTerms = [];
        const lowerContent = content.toLowerCase();
        
        this.legalTerms.forEach(term => {
            if (lowerContent.includes(term.toLowerCase())) {
                foundTerms.push(term);
            }
        });
        
        return foundTerms;
    }

    generateDetails(foundTerms, sourceDetails, caseData) {
        let details = `${caseData.name} raised intellectual disability claims in legal proceedings. `;
        
        if (foundTerms.includes('IQ of 70 or below')) {
            details += `IQ evaluations documented scores meeting threshold criteria. `;
        }
        
        if (foundTerms.includes('Expert testimony')) {
            details += `Expert testimony provided regarding intellectual functioning. `;
        }
        
        if (foundTerms.includes('Atkins v. Virginia')) {
            details += `Claims raised under Atkins v. Virginia precedent. `;
        }
        
        return details;
    }

    generateSourceSummary(sourceDetails) {
        const sourceCounts = {};
        sourceDetails.forEach(source => {
            const domain = new URL(source.url).hostname;
            sourceCounts[domain] = (sourceCounts[domain] || 0) + 1;
        });
        
        return Object.entries(sourceCounts)
            .map(([domain, count]) => `${domain} (${count} citations)`)
            .join('; ');
    }

    generateSourceUrls(sourceDetails) {
        return sourceDetails
            .map((source, index) => `[${index + 1}] ${source.url}`)
            .join(', ');
    }

    generateCitations(sourceDetails) {
        return sourceDetails
            .map((source, index) => `[${index + 1}] ${source.title}`)
            .join(', ');
    }

    generateLegalTermsSummary(foundTerms) {
        const termCounts = {};
        foundTerms.forEach(term => {
            termCounts[term] = (termCounts[term] || 0) + 1;
        });
        
        return Object.entries(termCounts)
            .map(([term, count]) => `✓ ${term} (+)[${count}]`)
            .join(', ');
    }

    pauseResearch() {
        this.isPaused = true;
        this.updateButtons();
        this.updateStatus('generalStatus', 'Research paused', 'running');
    }

    stopResearch() {
        this.isRunning = false;
        this.isPaused = false;
        this.updateButtons();
        this.updateStatus('generalStatus', 'Research stopped', 'error');
        this.updatePhaseActive(null);
    }

    completeResearch() {
        this.isRunning = false;
        this.isPaused = false;
        this.updateButtons();
        this.updateStatus('generalStatus', 'Research completed successfully!', 'complete');
        this.updatePhaseActive(null);
        document.getElementById('downloadBtn').disabled = false;
    }

    downloadResults() {
        // Download Phase 1 results
        this.downloadCSV(this.phase1Results, 'phase1_results.csv');
        
        // Download Phase 2 results
        this.downloadCSV(this.phase2Results, 'phase2_results.csv');
    }

    downloadCSV(data, filename) {
        if (data.length === 0) return;
        
        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(','),
            ...data.map(row => headers.map(header => `"${row[header] || ''}"`).join(','))
        ].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    // UI Helper Methods
    updateProgress(phase, current, total) {
        const percentage = total > 0 ? (current / total) * 100 : 0;
        document.getElementById(`${phase}Progress`).style.width = `${percentage}%`;
        document.getElementById(`${phase}Stats`).textContent = `${current}/${total} cases processed`;
        
        const elapsed = this.startTime ? new Date() - this.startTime : 0;
        const timeStr = this.formatTime(elapsed);
        document.getElementById(`${phase}Time`).textContent = timeStr;
    }

    updateCurrentCase(elementId, caseName) {
        document.getElementById(elementId).textContent = `Processing: ${caseName}`;
    }

    updateStatus(elementId, message, type) {
        const element = document.getElementById(elementId);
        element.textContent = message;
        element.className = `status status-${type}`;
    }

    updatePhaseActive(activePhaseId) {
        ['phase1Section', 'phase2Section'].forEach(id => {
            const element = document.getElementById(id);
            if (id === activePhaseId) {
                element.classList.add('phase-active');
            } else {
                element.classList.remove('phase-active');
            }
        });
    }

    updateButtons() {
        document.getElementById('startBtn').disabled = this.isRunning;
        document.getElementById('pauseBtn').disabled = !this.isRunning;
        document.getElementById('stopBtn').disabled = !this.isRunning;
    }

    formatTime(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize when popup opens
document.addEventListener('DOMContentLoaded', () => {
    new LegalResearcher();
});