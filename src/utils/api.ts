import type {
  CareerGuidanceResult,
  CareerProfileInput,
  ResumeAnalysisResult,
  VerifiedWebResource,
} from '../types/guidefy';

async function fetchJsonSafe<T>(
  url: string,
  init: RequestInit,
  retryOnHtml = true
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.headers || {}),
    },
  });

  const rawText = await res.text();
  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html');

  if (looksLikeHtml) {
    if (retryOnHtml) {
      await new Promise((r) => setTimeout(r, 800));
      return fetchJsonSafe<T>(url, init, false);
    }
    throw new Error(
      'The server returned an HTML page instead of JSON (it may have been restarting or timed out). Please try again.'
    );
  }

  let data: unknown = null;
  if (trimmed) {
    try {
      data = JSON.parse(trimmed);
    } catch {
      if (!res.ok) {
        throw new Error(`Request failed (${res.status}). Please try again.`);
      }
      throw new Error('Received an invalid response from the server. Please try again.');
    }
  }

  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function apiAnalyzeResume(params: {
  file?: File | null;
  resumeText?: string;
  targetRole?: string;
}): Promise<ResumeAnalysisResult> {
  if (params.file) {
    const formData = new FormData();
    formData.append('resumeFile', params.file);
    if (params.targetRole && params.targetRole.trim()) {
      formData.append('targetRole', params.targetRole.trim());
    }
    return fetchJsonSafe<ResumeAnalysisResult>('/api/resume/analyze', {
      method: 'POST',
      body: formData,
    });
  }

  return fetchJsonSafe<ResumeAnalysisResult>('/api/resume/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      resumeText: params.resumeText?.trim() || '',
      targetRole: params.targetRole?.trim() || '',
    }),
  });
}

export async function apiGenerateCareerGuidance(
  profile: CareerProfileInput
): Promise<CareerGuidanceResult> {
  return fetchJsonSafe<CareerGuidanceResult>('/api/career/guide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
}

export async function apiSendChatMessage(params: {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  contextSummary?: string;
}): Promise<{ reply: string; sources: VerifiedWebResource[] }> {
  return fetchJsonSafe<{ reply: string; sources: VerifiedWebResource[] }>('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}
