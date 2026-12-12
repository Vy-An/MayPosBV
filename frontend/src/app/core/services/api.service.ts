import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  BatchTicketsResponseData,
  CreatePatientPayload,
  IssueBatchTicketsPayload,
  IssueTicketPayload,
  Patient,
  PatientLookupResult,
  SpecialtiesResponseData,
  Ticket,
} from '../models/kiosk.models';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  getSpecialties(): Observable<ApiResponse<SpecialtiesResponseData>> {
    return this.http.get<ApiResponse<SpecialtiesResponseData>>(
      `${this.baseUrl}/kiosk/specialties`
    );
  }

  lookupPatient(query: string): Observable<ApiResponse<PatientLookupResult>> {
    const params = new HttpParams().set('q', query.trim());
    return this.http.get<ApiResponse<PatientLookupResult>>(`${this.baseUrl}/patients/lookup`, {
      params,
    });
  }

  createPatient(payload: CreatePatientPayload): Observable<ApiResponse<Patient>> {
    return this.http.post<ApiResponse<Patient>>(`${this.baseUrl}/patients`, payload);
  }

  issueTicket(payload: IssueTicketPayload): Observable<ApiResponse<Ticket>> {
    return this.http.post<ApiResponse<Ticket>>(`${this.baseUrl}/tickets/issue`, payload);
  }

  issueTicketsBatch(
    payload: IssueBatchTicketsPayload
  ): Observable<ApiResponse<BatchTicketsResponseData>> {
    return this.http.post<ApiResponse<BatchTicketsResponseData>>(
      `${this.baseUrl}/tickets/issue-batch`,
      payload
    );
  }

  getTicketByCode(ticketCode: string): Observable<ApiResponse<Ticket>> {
    return this.http.get<ApiResponse<Ticket>>(
      `${this.baseUrl}/tickets/${encodeURIComponent(ticketCode.trim())}`
    );
  }
}
