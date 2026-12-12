import { Injectable, signal } from '@angular/core';
import {
  BatchTicketFailure,
  ExamType,
  FollowUpAppointment,
  FollowUpEvaluation,
  Patient,
  RerouteMeta,
  Ticket,
  VisitType,
} from '../models/kiosk.models';

@Injectable({
  providedIn: 'root',
})
export class KioskStateService {
  readonly patient = signal<Patient | null>(null);
  readonly followUpAppointment = signal<FollowUpAppointment | null>(null);
  readonly followUpEvaluation = signal<FollowUpEvaluation | null>(null);
  readonly recentTickets = signal<Ticket[]>([]);
  readonly preselectedSpecialtyCode = signal<string | null>(null);
  readonly selectedExamType = signal<ExamType>('BHYT (CHƯA DUYỆT)');
  readonly selectedVisitType = signal<VisitType>('KHAM_MOI');
  readonly issuedTicket = signal<Ticket | null>(null);
  readonly issuedTickets = signal<Ticket[]>([]);
  readonly failedBatchSpecialties = signal<BatchTicketFailure[]>([]);
  readonly rerouteMeta = signal<RerouteMeta | null>(null);

  setNewPatient(patient: Patient): void {
    this.patient.set(patient);
    this.followUpAppointment.set(null);
    this.followUpEvaluation.set(null);
    this.recentTickets.set([]);
    this.preselectedSpecialtyCode.set(null);
    this.selectedVisitType.set('KHAM_MOI');
    this.selectedExamType.set(patient.bhytNumber ? 'BHYT (CHƯA DUYỆT)' : 'KHÁM DỊCH VỤ');
  }

  setReturningPatient(
    patient: Patient,
    followUp: FollowUpAppointment | null,
    recentTickets: Ticket[],
    preselectSpecialtyCode: string | null = null,
    visitType: VisitType = 'KHAM_MOI',
    evaluation: FollowUpEvaluation | null = null
  ): void {
    this.patient.set(patient);
    this.followUpAppointment.set(followUp);
    this.followUpEvaluation.set(evaluation);
    this.recentTickets.set(recentTickets);
    this.preselectedSpecialtyCode.set(preselectSpecialtyCode);
    this.selectedVisitType.set(visitType);
    const lastExamType = recentTickets[0]?.examType;
    this.selectedExamType.set(
      lastExamType || (patient.bhytNumber ? 'BHYT (CHƯA DUYỆT)' : 'KHÁM DỊCH VỤ')
    );
  }

  setIssuedTicket(ticket: Ticket, meta: RerouteMeta | null = null): void {
    this.issuedTicket.set(ticket);
    this.issuedTickets.set([ticket]);
    this.failedBatchSpecialties.set([]);
    this.rerouteMeta.set(
      meta || {
        wasRerouted: ticket.wasRerouted,
        rerouteLevel: ticket.rerouteLevel,
        requestedRoomName: ticket.requestedRoomName,
        rerouteReason: ticket.rerouteReason,
      }
    );
  }

  setIssuedTickets(tickets: Ticket[], failed: BatchTicketFailure[] = []): void {
    this.issuedTickets.set(tickets);
    this.failedBatchSpecialties.set(failed);
    const first = tickets[0] || null;
    this.issuedTicket.set(first);
    this.rerouteMeta.set(
      first
        ? {
            wasRerouted: first.wasRerouted,
            rerouteLevel: first.rerouteLevel,
            requestedRoomName: first.requestedRoomName,
            rerouteReason: first.rerouteReason,
          }
        : null
    );
  }

  resetSession(): void {
    this.patient.set(null);
    this.followUpAppointment.set(null);
    this.followUpEvaluation.set(null);
    this.recentTickets.set([]);
    this.preselectedSpecialtyCode.set(null);
    this.selectedExamType.set('BHYT (CHƯA DUYỆT)');
    this.selectedVisitType.set('KHAM_MOI');
    this.issuedTicket.set(null);
    this.issuedTickets.set([]);
    this.failedBatchSpecialties.set([]);
    this.rerouteMeta.set(null);
  }
}
