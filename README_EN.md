# Follow-up Voice Summary Generator (Co-sign Version)

## Product Overview

**followup-voice-summary** is a voice summary generation tool designed specifically for hospital follow-up scenarios. Follow-up staff typically handle 20–50 follow-up calls daily, with the traditional method requiring manual audio review and dictation entry, taking 20–25 minutes. This tool can automatically complete the following in under 1 minute: voice transcription → structured extraction → caliber difference detection → co-sign PDF generation.

## Core Features

### 1. ASR Voice Transcription (Node.js)
- Supports MP3/WAV format audio parsing
- Supports Alibaba Cloud/Tencent Cloud/iFlytek Medical ASR API integration
- **Mock degradation**: Automatically switches to built-in example dialogue transcription when ASR is unavailable

### 2. LLM Structured Extraction (Python)
- Automatically extracts from transcribed text:
  - `patient_id` Patient ID
  - `date` Follow-up date
  - `chief_complaint` Chief complaint
  - `content_summary` Content summary
  - `next_plan` Next plan
  - `alerts` Alert items
- **Rule engine degradation**: Uses keyword matching + regex extraction for basic fields when LLM is unavailable

### 3. Caliber Difference Detection Engine (Core Differentiator)
- Automatically compares key fields between **follow-up summary** and **historical EMR summary**
- Common difference types:
  - **Expression difference**: Inconsistency between colloquial and written expression
  - **Value difference**: Medication dosage/frequency difference
  - **Omission difference**: Recorded in EMR but not mentioned in follow-up
- Generates explanatory text for each difference for secondary verification by follow-up staff

### 4. Co-sign PDF Generation
- Layout design conforming to hospital printing conventions
- Contains: Follow-up summary form + Caliber difference list + Signature section
- Supports automatic multi-page pagination with signature section on the last page
- Optional "For Internal Use Only" watermark

### 5. API + CLI Dual Entry Points
- **REST API**: `POST /followup` uploads audio + EMR summary → returns structured result
- **CLI tool**: `followup-voice-summary --audio <file> --emr <jsonfile> --output <dir>`
- Supports batch processing (CSV format for multiple patients)

## Minimum Data Contract

### Input
```json
{
  "audio": "Audio file path (MP3/WAV)",
  "emr_summary": {
    "patient_id": "Patient ID",
    "diagnosis": "Historical diagnosis",
    "medication": "Historical medication",
    "last_followup": "Last follow-up date"
  }
}
```

### Output
```json
{
  "followup_summary": {
    "patient_id": "Patient ID",
    "date": "2026-05-19",
    "chief_complaint": "Chief complaint",
    "content_summary": "Content summary",
    "next_plan": "Next plan",
    "alerts": ["Alert items"]
  },
  "caliber_diff": [
    {
      "field": "medication",
      "type": "Value difference",
      "emr_value": "Metformin 500mg bid",
      "followup_value": "Metformin 500mg tid",
      "note": "Medication frequency inconsistency, please verify"
    }
  ],
  "pdf_path": "output/Followup_Summary_20260519.pdf"
}
```

## Technical Architecture

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Audio File  │───▶│  ASR Transcribe│───▶│  LLM Extract │
│  MP3/WAV     │    │  (Node.js)    │    │  (Python)    │
└─────────────┘    └─────────────┘    └─────────────┘
                                              │
                                              ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Co-sign PDF│◀───│  Caliber Diff│◀───│  EMR Summary│
│  (Python)   │    │  Detection   │    │  JSON       │
└─────────────┘    └─────────────┘    └─────────────┘
```

## Installation

### Environment Requirements

- Node.js >= 18.0.0
- Python >= 3.10

```bash
# Clone the project
git clone <repository-url>
cd followup-voice-summary

# Install Node.js dependencies
npm install

# Install Python dependencies
pip install -r requirements.txt
```

## Directory Structure

```
followup-voice-summary/
├── src/
│   ├── asr/          # ASR voice transcription module
│   ├── llm/          # LLM structured extraction module
│   ├── caliber/      # Caliber difference detection engine
│   ├── output/       # PDF generation module
│   ├── api/          # REST API service
│   ├── cli.js        # CLI entry point
│   └── config/       # Configuration management
├── tests/            # Test files
├── data/             # Sample data
├── docs/             # Detailed documentation
│   ├── api.md        # API documentation
│   ├── cli.md        # CLI usage guide
│   ├── troubleshooting.md  # Troubleshooting
│   └── deployment.md # Deployment guide
└── buymeacoffee.png
```

## Usage

### CLI Usage

```bash
# Single follow-up audio processing
node src/cli.js --audio data/sample.mp3 --emr data/emr-sample.json --output output/

# Batch processing
node src/cli.js --batch data/followups.csv --output output/

# Interactive mode
node src/cli.js --interactive

# View help
node src/cli.js --help
```

### API Usage

```bash
# Start the service
npm start

# Call the endpoint
curl -X POST http://localhost:3000/followup \
  -F "audio=@data/sample.mp3" \
  -F "emr=@data/emr-sample.json"
```

## Documentation

- [API Documentation](docs/api.md) - REST API endpoint details
- [CLI Usage Guide](docs/cli.md) - Command line tool details
- [Troubleshooting](docs/troubleshooting.md) - Problem solving and degradation solutions
- [Deployment Guide](docs/deployment.md) - Docker and server deployment

## Degradation Mechanism

| Component | When Unavailable | Degradation Solution |
|-----------|------------------|----------------------|
| ASR Service | Automatic switch | Mock transcribed text |
| LLM Service | Automatic switch | Rule engine extraction |

## Application Scenarios

- **Follow-up Staff**: Handles 20–50 daily follow-up calls, saving 20–25 minutes per call
- **Quality Control Department**: Quick verification of follow-up records vs EMR differences during quarterly sampling
- **Medical Affairs Department**: Digitalization of co-sign process, reducing manual transfer

## Performance Metrics

- End-to-end processing: ≤ 60 seconds (vs. manual 20–25 minutes)
- ASR transcription: ≤ 30 seconds (30-minute audio)
- LLM extraction: ≤ 5 seconds
- Caliber difference detection: ≤ 2 seconds
- PDF generation: ≤ 10 seconds