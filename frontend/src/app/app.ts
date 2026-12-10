import { Component, OnInit, inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FullCalendarModule } from '@fullcalendar/angular';
import {
  CalendarOptions,
  DateSelectArg,
  EventClickArg,
  EventDropArg,
  EventContentArg
} from '@fullcalendar/core';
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
          <div class="brand-text">
            <h1>Schedule & Events</h1>
            <p>Add single-day, timed, or full-week events across Month, Week, and Day views</p>
          </div>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openNewEventModal('day')">
            + Day Event
          </button>
          <button class="btn btn-primary" (click)="openNewEventModal('week')">
            + Week Event
          </button>
        </div>
      </header>

      <!-- Main Calendar Card -->
      <main class="calendar-card">
        <full-calendar [options]="calendarOptions"></full-calendar>
      </main>

      <!-- Custom Responsive Modal for Create / Edit / Delete -->
      <div class="modal-backdrop" *ngIf="isModalOpen" (click)="closeModal()">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h2>{{ isEditMode ? 'Edit Event' : 'Create Event' }}</h2>
            <button type="button" class="close-btn" (click)="closeModal()" aria-label="Close modal">✕</button>
          </div>

          <form (ngSubmit)="saveEvent()" class="modal-form">
            <div class="form-group">
              <label for="title">Event Title</label>
              <input
                id="title"
                type="text"
                [(ngModel)]="formEvent.title"
                name="title"
                placeholder="e.g., Sprint Week or Daily Standup"
                required
                autofocus
              />
            </div>

            <!-- Duration Type: Single Day vs Full Week -->
            <div class="form-group">
              <label>Event Span</label>
              <div class="span-toggle-row">
                <button
                  type="button"
                  class="span-btn"
                  [class.active]="eventSpan === 'day'"
                  (click)="setEventSpan('day')"
                >
                  Single Day
                </button>
                <button
                  type="button"
                  class="span-btn"
                  [class.active]="eventSpan === 'week'"
                  (click)="setEventSpan('week')"
                >
                  Full Week (7 Days)
                </button>
              </div>
            </div>

            <!-- All-Day Toggle (for Single Day events) -->
            <div class="checkbox-row" *ngIf="eventSpan === 'day'">
              <label class="checkbox-label">
                <input
                  type="checkbox"
                  [(ngModel)]="formEvent.allDay"
                  name="allDay"
                  (change)="onAllDayToggle()"
                />
                <span>All-day event</span>
              </label>
            </div>

            <!-- Color Selection -->
            <div class="form-group">
              <label>Event Color</label>
              <div class="color-picker-row">
                <button
                  type="button"
                  *ngFor="let c of colorPresets"
                  class="color-swatch"
                  [style.background-color]="c.hex"
                  [class.selected]="formEvent.color === c.hex"
                  [title]="c.name"
                  (click)="formEvent.color = c.hex"
                >
                  <span *ngIf="formEvent.color === c.hex">✓</span>
                </button>
                <input
                  type="color"
                  [(ngModel)]="formEvent.color"
                  name="customColor"
                  class="custom-color-input"
                  title="Pick custom color"
                />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="start">Start</label>
                <input
                  id="start"
                  [type]="formEvent.allDay ? 'date' : 'datetime-local'"
                  [(ngModel)]="formEvent.start"
                  (ngModelChange)="onStartDateChange()"
                  name="start"
                  required
                />
              </div>
              <div class="form-group">
                <label for="end">{{ eventSpan === 'week' ? 'End (Auto +7 Days)' : 'End (Optional)' }}</label>
                <input
                  id="end"
                  [type]="formEvent.allDay ? 'date' : 'datetime-local'"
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
      width: 100%;
      max-width: 1140px;
      margin: 0 auto;
      padding: clamp(1rem, 3vw, 2rem) clamp(0.75rem, 2.5vw, 1.5rem) 3rem;
    }

    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.25rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      min-width: 0;
    }

    .brand-icon {
      width: 44px;
      height: 44px;
      flex-shrink: 0;
      background: linear-gradient(135deg, #4f46e5, #6366f1);
      color: white;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.35rem;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);
    }

    .brand-text h1 {
      font-size: clamp(1.2rem, 2.5vw, 1.5rem);
      font-weight: 700;
      color: #f8fafc;
      letter-spacing: -0.02em;
    }

    .brand-text p {
      font-size: 0.84rem;
      color: #cbd5e1;
      margin-top: 2px;
    }

    .header-actions {
      display: flex;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .calendar-card {
      background: #334155;
      border-radius: 16px;
      padding: clamp(0.75rem, 2.5vw, 1.5rem);
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.25);
      border: 1px solid #475569;
      overflow-x: auto;
    }

    /* Buttons */
    .btn {
      padding: 0.6rem 1.1rem;
      border-radius: 9px;
      font-weight: 600;
      font-size: 0.875rem;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.15s ease;
      white-space: nowrap;
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-primary {
      background: linear-gradient(135deg, #facc15, #d4af37);
      border-color: #b45309;
      color: #0f172a;
      box-shadow: 0 2px 6px rgba(180, 83, 9, 0.3);
    }

    .btn-primary:hover:not(:disabled) {
      background: linear-gradient(135deg, #fde047, #eab308);
      border-color: #92400e;
    }

    .btn-secondary {
      background: #f1f5f9;
      border-color: #cbd5e1;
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

    /* Span Selector & Checkbox */
    .span-toggle-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
    }

    .span-btn {
      padding: 0.55rem 0.75rem;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #334155;
      font-weight: 600;
      font-size: 0.84rem;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .span-btn.active {
      background: linear-gradient(135deg, #facc15, #d4af37);
      border-color: #b45309;
      color: #0f172a;
      box-shadow: 0 1px 4px rgba(180, 83, 9, 0.25);
    }

    .checkbox-row {
      display: flex;
      align-items: center;
    }

    .checkbox-label {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: #334155;
      cursor: pointer;
    }

    .checkbox-label input[type="checkbox"] {
      width: 16px;
      height: 16px;
      accent-color: #d4af37;
      cursor: pointer;
    }

    /* Color Swatches */
    .color-picker-row {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
    }

    .color-swatch {
      width: 32px;
      height: 32px;
      border-radius: 9999px;
      border: 2px solid transparent;
      color: #ffffff;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.12s ease, box-shadow 0.12s ease;
    }

    .color-swatch:hover {
      transform: scale(1.1);
    }

    .color-swatch.selected {
      border-color: #0f172a;
      box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #0f172a;
    }

    .custom-color-input {
      width: 34px;
      height: 34px;
      padding: 0;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: transparent;
      cursor: pointer;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 1rem;
      overflow-y: auto;
    }

    .modal-box {
      background: #ffffff;
      border-radius: 16px;
      width: 100%;
      max-width: 460px;
      max-height: 92vh;
      overflow-y: auto;
      padding: 1.5rem;
      box-shadow: 0 20px 35px rgba(15, 23, 42, 0.25);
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
      font-size: 1.15rem;
      color: #64748b;
      cursor: pointer;
      padding: 6px 10px;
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

    .form-group input[type="text"],
    .form-group input[type="date"],
    .form-group input[type="datetime-local"],
    .form-group textarea {
      width: 100%;
      padding: 0.65rem 0.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-family: inherit;
      font-size: 0.92rem;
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
      gap: 0.6rem;
      margin-top: 0.5rem;
      flex-wrap: wrap;
    }

    .right-actions {
      display: flex;
      gap: 0.6rem;
      margin-left: auto;
    }

    /* Mobile Breakpoints */
    @media (max-width: 640px) {
      .top-bar {
        flex-direction: column;
        align-items: stretch;
      }

      .header-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }

      .header-actions .btn {
        width: 100%;
        padding: 0.75rem 0.75rem;
        font-size: 0.9rem;
      }

      .brand-text p {
        font-size: 0.78rem;
      }

      .calendar-card {
        border-radius: 12px;
      }

      .form-row {
        grid-template-columns: 1fr;
      }

      .form-group input,
      .form-group textarea {
        font-size: 16px;
      }
    }

    @media (max-width: 480px) {
      .modal-backdrop {
        align-items: flex-end;
        padding: 0;
      }

      .modal-box {
        border-radius: 18px 18px 0 0;
        padding: 1.25rem 1rem 1.5rem;
        max-height: 88vh;
      }

      .modal-actions {
        flex-direction: column-reverse;
        align-items: stretch;
      }

      .right-actions {
        margin-left: 0;
        display: grid;
        grid-template-columns: 1fr 1fr;
      }

      .modal-actions .btn {
        width: 100%;
        padding: 0.7rem;
      }
    }
  `]
})
export class App implements OnInit {
  private eventService = inject(EventService);
  private platformId = inject(PLATFORM_ID);

  isModalOpen = false;
  isEditMode = false;
  selectedEventId: string | null = null;
  eventSpan: 'day' | 'week' = 'day';

  colorPresets = [
    { name: 'Indigo', hex: '#4f46e5' },
    { name: 'Emerald', hex: '#10b981' },
    { name: 'Rose', hex: '#e11d48' },
    { name: 'Amber', hex: '#d97706' },
    { name: 'Sky', hex: '#0284c7' },
    { name: 'Violet', hex: '#7c3aed' }
  ];

  formEvent: CalendarEvent = {
    title: '',
    start: '',
    end: '',
    allDay: true,
    description: '',
    color: '#4f46e5'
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
    selectLongPressDelay: 250,
    eventLongPressDelay: 250,
    dayMaxEvents: true,
    events: [],
    select: (info: DateSelectArg) => this.handleDateSelect(info),
    eventClick: (info: EventClickArg) => this.handleEventClick(info),
    eventDrop: (info: EventDropArg) => this.handleEventDrop(info),
    eventContent: (arg: EventContentArg) => this.renderEventContent(arg)
  };

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.loadEvents();
    }
  }

  loadEvents(): void {
    this.eventService.getEvents().subscribe((data) => {
      this.calendarOptions = {
        ...this.calendarOptions,
        events: data
      };
    });
  }

  private addDays(dateStr: string, days: number): string {
    const baseDate = dateStr.split('T')[0];
    const [y, m, d] = baseDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().split('T')[0];
  }

  private formatForInput(isoStr: string, allDay: boolean): string {
    if (!isoStr) return '';
    if (allDay) return isoStr.split('T')[0];
    return isoStr.length >= 16 ? isoStr.slice(0, 16) : `${isoStr.split('T')[0]}T09:00`;
  }

  setEventSpan(span: 'day' | 'week'): void {
    this.eventSpan = span;
    if (span === 'week') {
      this.formEvent.allDay = true;
      const startDate = (this.formEvent.start || new Date().toISOString().split('T')[0]).split('T')[0];
      this.formEvent.start = startDate;
      this.formEvent.end = this.addDays(startDate, 7);
    } else {
      const startDate = (this.formEvent.start || new Date().toISOString().split('T')[0]).split('T')[0];
      this.formEvent.start = this.formEvent.allDay ? startDate : `${startDate}T09:00`;
      this.formEvent.end = this.formEvent.allDay ? '' : `${startDate}T10:00`;
    }
  }

  onAllDayToggle(): void {
    const baseDate = (this.formEvent.start || new Date().toISOString().split('T')[0]).split('T')[0];
    if (this.formEvent.allDay) {
      this.formEvent.start = baseDate;
      this.formEvent.end = this.eventSpan === 'week' ? this.addDays(baseDate, 7) : '';
    } else {
      this.formEvent.start = `${baseDate}T09:00`;
      this.formEvent.end = `${baseDate}T10:00`;
    }
  }

  onStartDateChange(): void {
    if (this.eventSpan === 'week' && this.formEvent.start) {
      this.formEvent.end = this.addDays(this.formEvent.start, 7);
    }
  }

  renderEventContent(arg: EventContentArg) {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'space-between';
    container.style.width = '100%';
    container.style.gap = '4px';
    container.style.overflow = 'hidden';

    const titleSpan = document.createElement('span');
    titleSpan.textContent = arg.timeText ? `${arg.timeText} ${arg.event.title}` : arg.event.title;
    titleSpan.style.overflow = 'hidden';
    titleSpan.style.textOverflow = 'ellipsis';
    titleSpan.style.whiteSpace = 'nowrap';

    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = '×';
    deleteBtn.title = 'Remove event';
    deleteBtn.style.background = 'rgba(0, 0, 0, 0.22)';
    deleteBtn.style.border = 'none';
    deleteBtn.style.color = '#ffffff';
    deleteBtn.style.borderRadius = '4px';
    deleteBtn.style.padding = '0 5px';
    deleteBtn.style.fontSize = '13px';
    deleteBtn.style.lineHeight = '16px';
    deleteBtn.style.cursor = 'pointer';
    deleteBtn.style.flexShrink = '0';

    deleteBtn.addEventListener('click', (e: MouseEvent) => {
      e.stopPropagation();
      if (confirm(`Remove "${arg.event.title}"?`)) {
        this.eventService.deleteEvent(arg.event.id).subscribe(() => {
          this.loadEvents();
        });
      }
    });

    container.appendChild(titleSpan);
    container.appendChild(deleteBtn);
    return { domNodes: [container] };
  }

  openNewEventModal(span: 'day' | 'week' = 'day'): void {
    const today = new Date().toISOString().split('T')[0];
    this.isEditMode = false;
    this.selectedEventId = null;
    this.eventSpan = span;
    this.formEvent = {
      title: '',
      start: today,
      end: span === 'week' ? this.addDays(today, 7) : '',
      allDay: true,
      description: '',
      color: '#4f46e5'
    };
    this.isModalOpen = true;
  }

  handleDateSelect(selectInfo: DateSelectArg): void {
    selectInfo.view.calendar.unselect();
    this.isEditMode = false;
    this.selectedEventId = null;

    const startDay = selectInfo.startStr.split('T')[0];
    const endDay = selectInfo.endStr.split('T')[0];
    const diffDays = Math.round(
      (new Date(endDay).getTime() - new Date(startDay).getTime()) / (1000 * 60 * 60 * 24)
    );

    this.eventSpan = diffDays >= 7 ? 'week' : 'day';
    this.formEvent = {
      title: '',
      start: this.formatForInput(selectInfo.startStr, selectInfo.allDay),
      end: selectInfo.allDay
        ? (diffDays > 1 ? endDay : '')
        : this.formatForInput(selectInfo.endStr, false),
      allDay: selectInfo.allDay,
      description: '',
      color: '#4f46e5'
    };
    this.isModalOpen = true;
  }

  handleEventClick(clickInfo: EventClickArg): void {
    const ev = clickInfo.event;
    this.isEditMode = true;
    this.selectedEventId = ev.id;

    const startDay = ev.startStr.split('T')[0];
    const endDay = ev.endStr ? ev.endStr.split('T')[0] : '';
    const diffDays = endDay
      ? Math.round((new Date(endDay).getTime() - new Date(startDay).getTime()) / (1000 * 60 * 60 * 24))
      : 1;

    this.eventSpan = diffDays >= 7 ? 'week' : 'day';
    this.formEvent = {
      title: ev.title,
      start: this.formatForInput(ev.startStr, ev.allDay),
      end: ev.endStr ? this.formatForInput(ev.endStr, ev.allDay) : '',
      allDay: ev.allDay,
      description: ev.extendedProps['description'] || '',
      color: ev.backgroundColor || ev.extendedProps['color'] || '#4f46e5'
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
      description: this.formEvent.description || '',
      color: this.formEvent.color || '#4f46e5'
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
    if (confirm(`Remove "${this.formEvent.title}"?`)) {
      this.eventService.deleteEvent(this.selectedEventId).subscribe(() => {
        this.closeModal();
        this.loadEvents();
      });
    }
  }

  handleEventDrop(dropInfo: EventDropArg): void {
    const { id, startStr, endStr, allDay } = dropInfo.event;
    this.eventService.updateEvent(id, {
      start: startStr,
      end: endStr || undefined,
      allDay
    }).subscribe({
      error: () => dropInfo.revert()
    });
  }

  closeModal(): void {
    this.isModalOpen = false;
  }
}