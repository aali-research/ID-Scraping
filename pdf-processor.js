// PDF Processor for Legal Research Extension
class PDFProcessor {
    constructor() {
        this.legalTerms = [
            'Atkins v. Virginia',
            'intellectual disability',
            'mental retardation',
            'IQ',
            'expert testimony',
            'competency evaluation',
            'Eighth Amendment',
            'cruel and unusual punishment',
            'habeas corpus',
            'postconviction',
            'evidentiary hearing',
            'adaptive behavior',
            'subaverage intellectual functioning',
            'preponderance of the evidence'
        ];
    }

    async processPDFFromURL(url) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to fetch PDF: ${response.status}`);
            }

            const arrayBuffer = await response.arrayBuffer();
            return await this.extractTextFromPDF(arrayBuffer);
        } catch (error) {
            console.error('PDF processing error:', error);
            return {
                text: '',
                foundTerms: [],
                error: error.message,
                status: 'error'
            };
        }
    }

    async extractTextFromPDF(arrayBuffer) {
        try {
            // Basic PDF text extraction approach
            const uint8Array = new Uint8Array(arrayBuffer);
            const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
            const pdfString = decoder.decode(uint8Array);

            // Extract text content from PDF structure
            let extractedText = '';
            
            // Look for text objects in PDF
            const textMatches = pdfString.match(/\(([^)]+)\)/g);
            if (textMatches) {
                extractedText = textMatches
                    .map(match => match.replace(/[()]/g, ''))
                    .filter(text => text.length > 1 && /[a-zA-Z]/.test(text))
                    .join(' ');
            }

            // Alternative: Look for BT/ET text blocks
            const btMatches = pdfString.match(/BT\s+(.*?)\s+ET/gs);
            if (btMatches && extractedText.length < 100) {
                const btText = btMatches
                    .map(match => match.replace(/BT|ET/g, ''))
                    .join(' ')
                    .replace(/\[[^\]]*\]/g, ' ')
                    .replace(/\s+/g, ' ');
                extractedText += ' ' + btText;
            }

            // Clean up extracted text
            extractedText = extractedText
                .replace(/\\[nr]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

            const foundTerms = this.findLegalTermsInText(extractedText);

            return {
                text: extractedText,
                foundTerms: foundTerms,
                wordCount: extractedText.split(/\s+/).length,
                status: 'success'
            };
        } catch (error) {
            console.error('PDF text extraction error:', error);
            return {
                text: 'PDF text extraction failed',
                foundTerms: [],
                error: error.message,
                status: 'error'
            };
        }
    }

    findLegalTermsInText(text) {
        const foundTerms = [];
        const lowerText = text.toLowerCase();

        this.legalTerms.forEach(term => {
            if (lowerText.includes(term.toLowerCase())) {
                foundTerms.push({
                    term: term,
                    count: (lowerText.match(new RegExp(term.toLowerCase(), 'g')) || []).length
                });
            }
        });

        return foundTerms;
    }

    detectPDFLinks(searchResults) {
        return searchResults.filter(result => {
            const url = result.url.toLowerCase();
            return url.includes('.pdf') || 
                   url.includes('filetype:pdf') ||
                   url.includes('type=pdf') ||
                   result.title.toLowerCase().includes('pdf');
        });
    }

    async processEmbeddedPDF() {
        // Handle PDFs embedded in the current page
        try {
            const pdfEmbeds = document.querySelectorAll('embed[type="application/pdf"], object[type="application/pdf"]');
            const pdfIframes = document.querySelectorAll('iframe[src*=".pdf"]');
            
            if (pdfEmbeds.length > 0 || pdfIframes.length > 0) {
                // Try to extract text from embedded PDF
                const textContent = document.body.innerText;
                const foundTerms = this.findLegalTermsInText(textContent);
                
                return {
                    text: textContent,
                    foundTerms: foundTerms,
                    source: 'embedded_pdf',
                    status: 'success'
                };
            }
            
            return null;
        } catch (error) {
            console.error('Embedded PDF processing error:', error);
            return null;
        }
    }
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PDFProcessor;
} else if (typeof window !== 'undefined') {
    window.PDFProcessor = PDFProcessor;
}