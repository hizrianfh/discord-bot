const blockedPatterns: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(malware|ransomware|virus|backdoor|botnet)\b/i, reason: 'Konten berbahaya (malicious software).' },
  { pattern: /\b(bom|bomb|peledak|detonator)\b/i, reason: 'Konten berbahaya (senjata/peledak).' },
  { pattern: /\b(carding|phishing|steal password|curi akun|hack akun)\b/i, reason: 'Konten berbahaya (kejahatan siber).' },
  { pattern: /\b(child porn|eksploit anak|sexual minor)\b/i, reason: 'Konten eksplisit terlarang.' }
];

export type SafetyResult =
  | { allowed: true }
  | { allowed: false; reason: string };

export function analyzePrompt(prompt: string): SafetyResult {
  for (const entry of blockedPatterns) {
    if (entry.pattern.test(prompt)) {
      return {
        allowed: false,
        reason: `Permintaan berbahaya: ${entry.reason}`
      };
    }
  }

  return { allowed: true };
}
