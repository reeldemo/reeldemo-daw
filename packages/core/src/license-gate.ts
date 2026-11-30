/** Trial policy: after 14 days, export and AI generation lock; editing stays free. */

export interface LicenseGate {
  isTrialActive(): boolean;
  trialDaysRemaining(): number;
  canUseAiGeneration(): boolean;
  canExport(): boolean;
  canEdit(): boolean;
  snapshot(): LicenseGateSnapshot;
}

export interface LicenseGateSnapshot {
  trialEndsAt: string;
  licensed: boolean;
}

export class TrialLicenseGate implements LicenseGate {
  constructor(private readonly trialEndsAt: string) {}

  isTrialActive(): boolean {
    return new Date() < new Date(this.trialEndsAt);
  }

  trialDaysRemaining(): number {
    const ms = new Date(this.trialEndsAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
  }

  canEdit(): boolean {
    return true;
  }

  canUseAiGeneration(): boolean {
    return this.isTrialActive();
  }

  canExport(): boolean {
    return this.isTrialActive();
  }

  snapshot(): LicenseGateSnapshot {
    return { trialEndsAt: this.trialEndsAt, licensed: false };
  }
}

/** M1 stub — trial always active until real licensing ships. */
export class StubLicenseGate implements LicenseGate {
  constructor(private readonly trialEndsAt = defaultTrialEnd()) {}

  isTrialActive(): boolean {
    return new Date() < new Date(this.trialEndsAt);
  }

  trialDaysRemaining(): number {
    const ms = new Date(this.trialEndsAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
  }

  canEdit(): boolean {
    return true;
  }

  canUseAiGeneration(): boolean {
    return this.isTrialActive();
  }

  canExport(): boolean {
    return this.isTrialActive();
  }

  snapshot(): LicenseGateSnapshot {
    return { trialEndsAt: this.trialEndsAt, licensed: false };
  }
}

function defaultTrialEnd(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString();
}