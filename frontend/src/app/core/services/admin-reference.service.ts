import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../models/api.model';
import {
  ReferenceDeleteResult,
  ReferenceItem,
  ReferenceKind,
  ReferencePayload
} from '../models/reference.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class AdminReferenceService {
  private readonly api = inject(ApiService);

  list(kind: ReferenceKind): Observable<ReferenceItem[]> {
    return this.api
      .get<ApiResponse<ReferenceItem[]>>(`references/${kind}/admin`)
      .pipe(map((response) => response.data));
  }

  create(kind: ReferenceKind, payload: ReferencePayload): Observable<ReferenceItem> {
    return this.api
      .post<ApiResponse<ReferenceItem>>(`references/${kind}`, payload)
      .pipe(map((response) => response.data));
  }

  update(kind: ReferenceKind, id: string, payload: ReferencePayload): Observable<ReferenceItem> {
    return this.api
      .patch<ApiResponse<ReferenceItem>>(`references/${kind}/${encodeURIComponent(id)}`, payload)
      .pipe(map((response) => response.data));
  }

  remove(kind: ReferenceKind, id: string): Observable<ReferenceDeleteResult> {
    return this.api
      .delete<ApiResponse<ReferenceDeleteResult>>(`references/${kind}/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.data));
  }

  restore(kind: ReferenceKind, id: string): Observable<ReferenceItem> {
    return this.api
      .patch<ApiResponse<ReferenceItem>>(`references/${kind}/${encodeURIComponent(id)}/restore`, {})
      .pipe(map((response) => response.data));
  }
}
