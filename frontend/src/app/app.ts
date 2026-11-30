import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, DateSelectArg, EventClickArg, EventDropArg } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { EventService, CalendarEvent } from './event.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, FullCalendarModule],
  template: `
    <div class="app-shell">
      <!-- Top Header -->
      <header class="top-bar">
        <div class="brand">
          <div class="brand-icon">📅</div>
          <div>
            <h1>Schedule & Events</h1>
            <p>Click any date to schedule, drag to reschedule, or click an event to edit</p>
          </div>
        </div>
        <button class="btn btn-primary" (click)="openNewEventModal()">
          + New Event
        </button>
      </header>

      <!-- Main Calendar Card -->
      <main class="calendar-card">
        <full-calendar [options]="calendarOptions"></full-calendar>
      </main>

      <!-- Custom Modal for Create / Edit / Delete -->
      <div class="modal-backdrop" *ngIf="isModalOpen" (click)="closeModal()">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h2>{{ isEditMode ? 'Edit Event' : 'Create Event' }}</h2>
            <button class="close-btn" (click)="closeModal()">✕</button>
          </div>

          <form (ngSubmit)="saveEvent()" class="modal-form">
            <div class="form-group">
              <label for="title">Event Title</label>
              <input
                id="title"
                type="text"
                [(ngModel)]="formEvent.title"
                name="title"
                placeholder="e.g., Team Sprint Review"
                required
                autofocus
              />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="start">Start</label>
                <input
                  id="start"
                  type="text"
                  [(ngModel)]="formEvent.start"
                  name="start"
                  required
                />
              </div>
              <div class="form-group">
                <label for="end">End (Optional)</label>
                <input
                  id="end"
                  type="text"
                  [(ngModel)]="formEvent.end"
                  name="end"
                />
              </div>
            </div>

            <div class="form-group">
              <label for="description">Notes / Description</label>
              <textarea
                id="description"
                rows="3"
                [(ngModel)]="formEvent.description"
                name="description"
                placeholder="Add agenda, meeting link, or notes..."
              ></textarea>
            </div>

            <div class="modal-actions">
              <button
                *ngIf="isEditMode"
                type="button"
                class="btn btn-danger"
                (click)="deleteCurrentEvent()"
              >
                Delete
              </button>
              <div class="right-actions">
                <button type="button" class="btn btn-secondary" (click)="closeModal()">
                  Cancel
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="!formEvent.title.trim()">
                  {{ isEditMode ? 'Save Changes' : 'Add Event' }}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .app-shell {
      max-width: 1140px;
      margin: 0 auto;
      padding: 2rem 1.5rem 3rem;
    }

    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.9rem;
    }

    .brand-icon {
      width: 46px;
      height: 46px;
      background: linear-gradient(135deg, #4f46e5, #6366f1);
      color: white;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.4rem;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);
    }

    .brand h1 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.02em;
    }

    .brand p {
      font-size: 0.85rem;
      color: #64748b;
      margin-top: 2px;
    }

    .calendar-card {
      background: #ffffff;
      border-radius: 16px;
      padding: 1.5rem;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.05);
      border: 1px solid #e2e8f0;
    }

    /* Buttons */
    .btn {
      padding: 0.55rem 1.1rem;
      border-radius: 9px;
      font-weight: 600;
      font-size: 0.875rem;
      cursor: pointer;
      border: none;
      transition: all 0.15s ease;
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-primary {
      background: #4f46e5;
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(79, 70, 229, 0.3);
    }

    .btn-primary:hover:not(:disabled) {
      background: #4338ca;
    }

    .btn-secondary {
      background: #f1f5f9;
      color: #334155;
    }

    .btn-secondary:hover {
      background: #e2e8f0;
    }

    .btn-danger {
      background: #fee2e2;
      color: #dc2626;
    }

    .btn-danger:hover {
      background: #fecaca;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 1rem;
    }

    .modal-box {
      background: #ffffff;
      border-radius: 16px;
      width: 100%;
      max-width: 460px;
      padding: 1.5rem;
      box-shadow: 0 20px 35px rgba(15, 23, 42, 0.2);
      animation: popIn 0.16s ease-out;
    }

    @keyframes popIn {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 1; transform: scale(1); }
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.25rem;
    }

    .modal-header h2 {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .close-btn {
      background: none;
      border: none;
      font-size: 1.1rem;
      color: #64748b;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 6px;
    }

    .close-btn:hover {
      background: #f1f5f9;
      color: #0f172a;
    }

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .form-group label {
      font-size: 0.8rem;
      font-weight: 600;
      color: #475569;
    }

    .form-group input,
    .form-group textarea {
      padding: 0.6rem 0.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-family: inherit;
      font-size: 0.9rem;
      color: #0f172a;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .form-group input:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: #4f46e5;
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
    }

    .modal-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 0.5rem;
    }

    .right-actions {
      display: flex;
      gap: 0.6rem;
      margin-left: auto;
    }
  `]
})
export class App implements OnInit {
  private eventService = inject(EventService);

  isModalOpen = false;
  isEditMode = false;
  selectedEventId: string | null = null;

  formEvent: CalendarEvent = {
    title: '',
    start: '',
    end: '',
    allDay: true,
    description: ''
  };

  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay'
    },
    height: 'auto',
    editable: true,
    selectable: true,
    dayMaxEvents: true,
    events: [],
    select: (info: DateSelectArg) => this.handleDateSelect(info),
    eventClick: (info: EventClickArg) => this.handleEventClick(info),
    eventDrop: (info: EventDropArg) => this.handleEventDrop(info)
  };

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.eventService.getEvents().subscribe((data) => {
      this.calendarOptions = {
        ...this.calendarOptions,
        events: data
      };
    });
  }

  openNewEventModal(): void {
    const today = new Date().toISOString().split('T')[0];
    this.isEditMode = false;
    this.selectedEventId = null;
    this.formEvent = {
      title: '',
      start: today,
      end: '',
      allDay: true,
      description: ''
    };
    this.isModalOpen = true;
  }

  handleDateSelect(selectInfo: DateSelectArg): void {
    selectInfo.view.calendar.unselect();
    this.isEditMode = false;
    this.selectedEventId = null;
    this.formEvent = {
      title: '',
      start: selectInfo.startStr,
      end: selectInfo.endStr,
      allDay: selectInfo.allDay,
      description: ''
    };
    this.isModalOpen = true;
  }

  handleEventClick(clickInfo: EventClickArg): void {
    const ev = clickInfo.event;
    this.isEditMode = true;
    this.selectedEventId = ev.id;
    this.formEvent = {
      title: ev.title,
      start: ev.startStr,
      end: ev.endStr || '',
      allDay: ev.allDay,
      description: ev.extendedProps['description'] || ''
    };
    this.isModalOpen = true;
  }

  saveEvent(): void {
    if (!this.formEvent.title.trim()) return;

    const payload: CalendarEvent = {
      title: this.formEvent.title.trim(),
      start: this.formEvent.start,
      end: this.formEvent.end || undefined,
      allDay: this.formEvent.allDay,
      description: this.formEvent.description || ''
    };

    if (this.isEditMode && this.selectedEventId) {
      this.eventService.updateEvent(this.selectedEventId, payload).subscribe(() => {
        this.closeModal();
        this.loadEvents();
      });
    } else {
      this.eventService.createEvent(payload).subscribe(() => {
        this.closeModal();
        this.loadEvents();
      });
    }
  }

  deleteCurrentEvent(): void {
    if (!this.selectedEventId) return;
    this.eventService.deleteEvent(this.selectedEventId).subscribe(() => {
      this.closeModal();
      this.loadEvents();
    });
  }

  handleEventDrop(dropInfo: EventDropArg): void {
    const { id, startStr, endStr } = dropInfo.event;
    this.eventService.updateEvent(id, {
      start: startStr,
      end: endStr || undefined
    }).subscribe({
      error: () => dropInfo.revert()
    });
  }

  closeModal(): void {
    this.isModalOpen = false;
  }
}