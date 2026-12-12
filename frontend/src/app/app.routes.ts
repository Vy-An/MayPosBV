import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.HomeComponent),
  },
  {
    path: 'new-patient',
    loadComponent: () =>
      import('./features/new-patient/new-patient').then((m) => m.NewPatientComponent),
  },
  {
    path: 'returning-patient',
    loadComponent: () =>
      import('./features/returning-patient/returning-patient').then(
        (m) => m.ReturningPatientComponent
      ),
  },
  {
    path: 'select-department',
    loadComponent: () =>
      import('./features/select-department/select-department').then(
        (m) => m.SelectDepartmentComponent
      ),
  },
  {
    path: 'ticket/:ticketCode',
    loadComponent: () =>
      import('./features/ticket-result/ticket-result').then((m) => m.TicketResultComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
