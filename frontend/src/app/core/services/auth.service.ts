import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  academic_title?: string;
  role: string;
  avatar_url?: string;
  institution_name?: string;
  username?: string;
  person_slug?: string;
  lncc_url?: string;
  is_active: boolean;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: UserProfile;
}

export interface SsoResponse {
  authenticated: boolean;
  access_token?: string;
  token_type?: string;
  expires_in_minutes?: number;
  user?: UserProfile;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = 'api/v1/auth';

  private readonly TOKEN_KEY = 'c3pa_auth_token';
  private readonly USER_KEY = 'c3pa_auth_user';

  currentUser = signal<UserProfile | null>(this.getStoredUser());
  token = signal<string | null>(this.getStoredToken());
  isAuthenticated = computed(() => !!this.currentUser() && !!this.token());

  constructor() {
    if (this.token()) {
      this.verifySession();
    } else {
      this.trySsoLogin();
    }
  }

  private getStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private getStoredUser(): UserProfile | null {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem(this.USER_KEY);
    if (!stored) return null;
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }

  private persistSession(token: string, user: UserProfile): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(this.TOKEN_KEY, token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    }
    this.token.set(token);
    this.currentUser.set(user);
  }

  login(identifier: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.apiUrl}/login`,
      { email: identifier, password },
      { withCredentials: true }
    ).pipe(
      tap((res) => {
        this.persistSession(res.access_token, res.user);
      })
    );
  }

  trySsoLogin(): void {
    this.http.get<SsoResponse>(`${this.apiUrl}/sso`, { withCredentials: true }).subscribe({
      next: (res) => {
        if (res.authenticated && res.access_token && res.user) {
          this.persistSession(res.access_token, res.user);
        }
      },
      error: () => {
        // Sin sesión previa de LNCC
      }
    });
  }

  logout(): void {
    this.http.post(`${this.apiUrl}/logout`, {}, { withCredentials: true }).subscribe({
      next: () => {},
      error: () => {}
    });
    if (typeof window !== 'undefined') {
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
    }
    this.token.set(null);
    this.currentUser.set(null);
  }

  verifySession(): void {
    const t = this.token();
    if (!t) return;

    this.http.get<UserProfile>(`${this.apiUrl}/me`, {
      headers: { Authorization: `Bearer ${t}` }
    }).subscribe({
      next: (user) => {
        this.currentUser.set(user);
        if (typeof window !== 'undefined') {
          localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        }
      },
      error: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(this.TOKEN_KEY);
          localStorage.removeItem(this.USER_KEY);
        }
        this.token.set(null);
        this.currentUser.set(null);
        this.trySsoLogin();
      }
    });
  }

  getAuthHeaders(): { [header: string]: string } {
    const t = this.token();
    return t ? { Authorization: `Bearer ${t}` } : {};
  }
}
