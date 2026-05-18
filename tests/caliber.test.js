/**
 * Tests for caliber difference detection engine
 */

import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function runPython(script) {
    return new Promise((resolve, reject) => {
        const proc = spawn('python', ['-c', script], {
            cwd: path.join(__dirname, '..')
        });
        let stdout = '';
        let stderr = '';
        proc.stdout.on('data', d => stdout += d.toString());
        proc.stderr.on('data', d => stderr += d.toString());
        proc.on('close', code => {
            if (code !== 0) reject(new Error(stderr));
            else resolve(stdout.trim());
        });
        proc.on('error', reject);
    });
}

describe('Caliber Difference Detection', () => {

    it('should detect diagnosis omission differences', async () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

followup = {
    "patient_id": "P001",
    "diagnosis": [{"code": "J18.9", "name": "肺炎"}]
}
emr = {
    "patient_id": "P001",
    "diagnosis": [
        {"code": "J18.9", "name": "肺炎"},
        {"code": "E11.9", "name": "2型糖尿病"}
    ],
    "medications": [],
    "alerts": []
}

diffs = detect(followup, emr)
omission = [d for d in diffs if d.get('diff_type') == 'omission' and d.get('field') == 'diagnosis']
print("FOUND:" + str(len(omission)))
for d in omission:
    print("DESC:" + d.get('description', ''))
`;
        const result = await runPython(script);
        expect(result).toContain('FOUND:1');
        expect(result).toContain('2型糖尿病');
    });

    it('should detect medication dosage differences', async () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

followup = {
    "patient_id": "P002",
    "diagnosis": [],
    "medications": [{"name": "二甲双胍", "dosage": "500mg", "frequency": "bid"}]
}
emr = {
    "patient_id": "P002",
    "diagnosis": [],
    "medications": [{"name": "二甲双胍", "dosage": "850mg", "frequency": "bid"}],
    "alerts": []
}

diffs = detect(followup, emr)
dosage_diffs = [d for d in diffs if d.get('field') == 'medication_dosage']
print("FOUND:" + str(len(dosage_diffs)))
for d in dosage_diffs:
    print("DESC:" + d.get('description', ''))
    print("SEV:" + d.get('severity', ''))
`;
        const result = await runPython(script);
        expect(result).toContain('FOUND:1');
        expect(result).toContain('剂量不一致');
    });

    it('should generate notes for differences', async () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

followup = {
    "patient_id": "P003",
    "diagnosis": [],
    "medications": [],
    "alerts": ["青霉素过敏"]
}
emr = {
    "patient_id": "P003",
    "diagnosis": [],
    "medications": [],
    "alerts": ["青霉素过敏", "头孢过敏"]
}

diffs = detect(followup, emr)
alert_diffs = [d for d in diffs if d.get('field') == 'alerts']
print("FOUND:" + str(len(alert_diffs)))
for d in alert_diffs:
    print("NOTE:" + d.get('note', ''))
`;
        const result = await runPython(script);
        expect(result).toContain('FOUND:1');
        expect(result).toContain('头孢');
    });

    it('should classify diff types correctly', async () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

followup = {
    "patient_id": "P004",
    "diagnosis": [{"code": "Z00.0", "name": "健康检查"}],
    "medications": [],
    "alerts": []
}
emr = {
    "patient_id": "P004",
    "diagnosis": [],
    "medications": [],
    "alerts": []
}

diffs = detect(followup, emr)
extra_diffs = [d for d in diffs if d.get('diff_type') == 'extra']
print("FOUND:" + str(len(extra_diffs)))
print("TYPE:" + extra_diffs[0].get('diff_type', '') if extra_diffs else 'NONE')
`;
        const result = await runPython(script);
        expect(result).toContain('FOUND:1');
        expect(result).toContain('extra');
    });

    it('should assess severity correctly', async () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

followup = {
    "patient_id": "P005",
    "diagnosis": [],
    "medications": [],
    "alerts": []
}
emr = {
    "patient_id": "P005",
    "diagnosis": [],
    "medications": [],
    "alerts": ["严重过敏"]
}

diffs = detect(followup, emr)
print("SEVERITY:" + diffs[0].get('severity', 'NONE') if diffs else 'NO_DIFF')
`;
        const result = await runPython(script);
        expect(result).toContain('high');
    });

    it('should return empty list when no differences', async () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

followup = {
    "patient_id": "P006",
    "diagnosis": [{"code": "J18.9", "name": "肺炎"}],
    "medications": [{"name": "阿莫西林", "dosage": "500mg", "frequency": "tid"}],
    "alerts": []
}
emr = {
    "patient_id": "P006",
    "diagnosis": [{"code": "J18.9", "name": "肺炎"}],
    "medications": [{"name": "阿莫西林", "dosage": "500mg", "frequency": "tid"}],
    "alerts": []
}

diffs = detect(followup, emr)
print("COUNT:" + str(len(diffs)))
`;
        const result = await runPython(script);
        expect(result).toContain('COUNT:0');
    });
});