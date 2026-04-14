# ID Scraper 3.0 - Legal Research Chrome Extension

## Overview
A Chrome extension for conducting rigorous legal research to identify Atkins intellectual disability claims in death penalty cases. The extension operates in two phases with different search strategies and outputs separate CSV files for each phase.

## Features
- **Two-Phase Search Strategy**:
  - Phase 1: Broad query search using existing case queries
  - Phase 2: Focused "Name + State + Atkins + intellectual disability" searches
- **Source Filtering**: Only searches approved legal sources (courts, law schools, advocacy organizations)
- **Legal Term Analysis**: Identifies and tracks specific legal terms related to intellectual disability claims
- **Progress Tracking**: Live popup showing progress through both phases
- **CSV Output**: Generates separate CSV files for each phase with detailed results

## Installation
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the "ID Scraper 3.0" folder
5. The extension icon should appear in your toolbar

## Usage
1. Click the extension icon to open the popup
2. Upload your CSV file containing case data
3. Click "Start Research" to begin Phase 1
4. Monitor progress through both phases in the popup
5. Use "Pause" or "Stop" buttons to control the process
6. Click "Download Results" when complete to get both CSV files

## Input CSV Format
Your input CSV should contain columns like:
- `name` - Case/person name
- `state` - State where case occurred
- `query` - Search query for Phase 1
- Additional columns will be preserved in output

## Output CSV Columns
Both phase outputs include:
- `has_id_claim` - Whether intellectual disability claims were found
- `details` - Detailed description of findings with citations
- `source` - Summary of source types and citation counts
- `source_urls` - Numbered list of source URLs
- `citations` - Formal citations for each source
- `legal_terms_triggered` - Legal terms found with verification status

## Approved Sources
The extension only searches these pre-approved legal sources:
- Law.justia.com
- Deathpenaltyinfo.org
- Naacpldf.org
- Themarshallproject.org
- Government websites (.gov)
- Law school websites (law.*.edu)
- And other verified legal sources

## Legal Terms Tracked
The extension looks for key legal terms including:
- Atkins v. Virginia
- Intellectual disability
- IQ assessments and thresholds
- Expert testimony
- Competency evaluations
- Habeas corpus proceedings
- And 40+ other relevant legal terms

## Technical Notes
- Uses Chrome's content script and background service worker
- Implements delays between searches to avoid rate limiting
- Filters results through approved source validation
- Stores progress data locally for resumption capability

## Troubleshooting
- Ensure you have internet connectivity
- Check that the CSV file is properly formatted
- Make sure Chrome allows the extension to access websites
- Large datasets may take considerable time to complete

## Files Structure
- `manifest.json` - Extension configuration
- `popup.html/js` - User interface and main logic
- `content.js` - Web page interaction and search execution
- `background.js` - Cross-origin requests and data storage
- `approved_sources.txt` - List of approved legal sources
- `legal_terms copy.csv` - Legal terms to track in searches