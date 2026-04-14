// Background service worker for Chrome extension
chrome.runtime.onInstalled.addListener(() => {
    console.log('ID Scraper 3.0 extension installed');
});

// Handle messages from popup and content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'searchWithFetch') {
        // Handle searches that require fetching external content
        handleFetchSearch(request)
            .then(response => sendResponse(response))
            .catch(error => {
                console.error('Background search error:', error);
                sendResponse({ error: error.message });
            });
        return true; // Keep message channel open for async response
    }
});

async function handleFetchSearch(request) {
    const { urls, approvedSources } = request;
    const results = [];

    for (const url of urls.slice(0, 5)) { // Limit concurrent requests
        try {
            const response = await fetch(url);
            if (response.ok) {
                const text = await response.text();
                const content = extractTextFromHTML(text);
                
                results.push({
                    url: url,
                    content: content,
                    status: 'success'
                });
            }
        } catch (error) {
            console.error(`Error fetching ${url}:`, error);
            results.push({
                url: url,
                content: '',
                status: 'error',
                error: error.message
            });
        }
    }

    return results;
}

function extractTextFromHTML(html) {
    // Create a temporary DOM to parse HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    
    // Remove script and style elements
    const scriptsAndStyles = doc.querySelectorAll('script, style');
    scriptsAndStyles.forEach(el => el.remove());
    
    // Extract text content
    return doc.body ? doc.body.textContent.trim() : '';
}

// Storage utilities
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'saveProgress') {
        chrome.storage.local.set({
            researchProgress: request.data
        }, () => {
            sendResponse({ success: true });
        });
        return true;
    }
    
    if (request.action === 'loadProgress') {
        chrome.storage.local.get(['researchProgress'], (result) => {
            sendResponse(result.researchProgress || null);
        });
        return true;
    }
});