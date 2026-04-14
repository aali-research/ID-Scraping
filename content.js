// Content script for performing searches and analyzing web content
class SearchEngine {
    constructor() {
        this.approvedSources = [];
        this.searchResults = [];
        this.setupMessageListener();
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === 'performSearch') {
                this.performSearch(request.query, request.approvedSources)
                    .then(results => sendResponse(results))
                    .catch(error => {
                        console.error('Search error:', error);
                        sendResponse([]);
                    });
                return true; // Keep message channel open for async response
            }
        });
    }

    async performSearch(query, approvedSources) {
        this.approvedSources = approvedSources;
        const searchResults = [];

        try {
            // If we're already on a search results page, analyze current results
            if (this.isSearchResultsPage()) {
                const currentResults = this.extractSearchResults();
                searchResults.push(...currentResults);
            } else {
                // Navigate to Google and perform search
                await this.navigateToGoogle(query);
                await this.waitForResults();
                const googleResults = this.extractSearchResults();
                searchResults.push(...googleResults);
            }

            // Filter and process results based on approved sources
            const filteredResults = this.filterByApprovedSources(searchResults);
            
            // Visit approved sources and extract content
            const enrichedResults = await this.visitAndAnalyzeResults(filteredResults);

            return enrichedResults;
        } catch (error) {
            console.error('Search process error:', error);
            return [];
        }
    }

    isSearchResultsPage() {
        return window.location.hostname.includes('google.com') && 
               window.location.pathname.includes('/search');
    }

    async navigateToGoogle(query) {
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        window.location.href = searchUrl;
        await this.delay(3000); // Wait for page load
    }

    waitForResults() {
        return new Promise((resolve) => {
            const checkResults = () => {
                if (document.querySelector('#search') || document.querySelector('.g')) {
                    resolve();
                } else {
                    setTimeout(checkResults, 500);
                }
            };
            checkResults();
        });
    }

    extractSearchResults() {
        const results = [];
        const searchItems = document.querySelectorAll('.g, .tF2Cxc'); // Google result containers

        searchItems.forEach((item, index) => {
            try {
                const linkElement = item.querySelector('a[href]');
                const titleElement = item.querySelector('h3');
                const snippetElement = item.querySelector('.VwiC3b, .s3v9rd, .St0Sv');

                if (linkElement && titleElement) {
                    const url = linkElement.href;
                    const title = titleElement.textContent.trim();
                    const snippet = snippetElement ? snippetElement.textContent.trim() : '';

                    results.push({
                        url: url,
                        title: title,
                        snippet: snippet,
                        content: snippet, // Will be enriched later
                        index: index
                    });
                }
            } catch (error) {
                console.error('Error extracting result:', error);
            }
        });

        return results;
    }

    filterByApprovedSources(results) {
        return results.filter(result => {
            const url = result.url.toLowerCase();
            return this.approvedSources.some(source => {
                const sourceLower = source.toLowerCase().trim();
                
                // Handle specific patterns
                if (sourceLower.includes('law.') && sourceLower.includes('.edu')) {
                    return url.includes('law.') && url.includes('.edu');
                }
                
                if (sourceLower.includes('.gov')) {
                    return url.includes('.gov');
                }
                
                // Direct domain matches
                return url.includes(sourceLower);
            });
        });
    }

    async visitAndAnalyzeResults(results) {
        const enrichedResults = [];
        
        for (const result of results.slice(0, 10)) { // Limit to top 10 results
            try {
                const content = await this.fetchPageContent(result.url);
                enrichedResults.push({
                    ...result,
                    content: content || result.snippet
                });
            } catch (error) {
                console.error('Error fetching content for:', result.url);
                // Keep original result with snippet as content
                enrichedResults.push(result);
            }
        }

        return enrichedResults;
    }

    async fetchPageContent(url) {
        try {
            // For content scripts, we can only access content from the current page
            // This is a simplified version - in a real implementation, you might need
            // to use background script with fetch API or navigate to pages
            
            if (window.location.href === url) {
                return this.extractTextContent(document);
            }
            
            // Return null to indicate we couldn't fetch content
            return null;
        } catch (error) {
            console.error('Fetch error:', error);
            return null;
        }
    }

    extractTextContent(doc) {
        // Remove script and style elements
        const clonedDoc = doc.cloneNode(true);
        const scriptsAndStyles = clonedDoc.querySelectorAll('script, style');
        scriptsAndStyles.forEach(el => el.remove());

        // Get main content areas
        const contentSelectors = [
            'main',
            '[role="main"]',
            '.content',
            '.main-content',
            'article',
            '.article-body',
            '.post-content',
            '#content'
        ];

        for (const selector of contentSelectors) {
            const element = clonedDoc.querySelector(selector);
            if (element) {
                return element.textContent.trim();
            }
        }

        // Fallback to body content
        return clonedDoc.body ? clonedDoc.body.textContent.trim() : '';
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize search engine
new SearchEngine();