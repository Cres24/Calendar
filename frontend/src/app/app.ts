import { Component, OnInit, inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { FullCalendarModule } from '@fullcalendar/angular';
import {
  CalendarOptions,
  DateSelectArg,
  DateSpanApi,
  DatesSetArg,
  EventClickArg,
  EventDropArg,
  EventContentArg
} from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin, { EventResizeDoneArg } from '@fullcalendar/interaction';
import { EventService, CalendarEvent } from './event.service';

type ScheduleMode = 'day' | 'week' | 'month';
type RepeatFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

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
            <p>Click any event to view details, or select a future date/hour slot to create one</p>
          </div>
        </div>
        <button class="btn btn-primary new-event-btn" (click)="openNewEventModal()">
          + Add Event
        </button>
      </header>

      <!-- Main Calendar Card -->
      <main class="calendar-card">
        <full-calendar [options]="calendarOptions"></full-calendar>
      </main>

      <!-- Custom Responsive Modal for Event Details / Create / Edit -->
      <div class="modal-backdrop" *ngIf="isModalOpen" (click)="closeModal()">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <!-- VIEW DETAILS MODE -->
          <ng-container *ngIf="isViewMode; else formTemplate">
            <div class="modal-header">
              <div class="detail-title-wrap">
                <span class="detail-color-dot" [style.background-color]="formEvent.color"></span>
                <h2>{{ formEvent.title }}</h2>
              </div>
              <button type="button" class="close-btn" (click)="closeModal()" aria-label="Close modal">✕</button>
            </div>

            <div class="event-details-body">
              <div class="detail-badge-row">
                <span class="detail-badge">{{ scheduleModeLabel }}</span>
                <span class="detail-badge secondary" *ngIf="isAllDay">All Day</span>
              </div>

              <div class="detail-item">
                <span class="detail-label">When</span>
                <p class="detail-value">{{ formattedEventWhen }}</p>
              </div>

              <div class="detail-item">
                <span class="detail-label">Notes / Description</span>
                <p class="detail-value description-text" [class.empty-notes]="!formEvent.description?.trim()">
                  {{ formEvent.description?.trim() ? formEvent.description : 'No notes added for this event.' }}
                </p>
              </div>
            </div>

            <div class="modal-actions">
              <button
                type="button"
                class="btn btn-danger"
                (click)="deleteCurrentEvent()"
              >
                Delete
              </button>
              <div class="right-actions">
                <button type="button" class="btn btn-secondary" (click)="closeModal()">
                  Close
                </button>
                <button type="button" class="btn btn-primary" (click)="switchToEditMode()">
                  Edit
                </button>
              </div>
            </div>
          </ng-container>

          <!-- CREATE / EDIT FORM MODE -->
          <ng-template #formTemplate>
            <div class="modal-header">
              <h2>{{ isEditMode ? 'Edit Event' : 'Add Event' }}</h2>
              <button type="button" class="close-btn" (click)="closeModal()" aria-label="Close modal">✕</button>
            </div>

            <form (ngSubmit)="saveEvent()" class="modal-form">
              <!-- View Format Selector: Day / Week / Month -->
              <div class="form-group">
                <label>Schedule Format</label>
                <div class="mode-toggle-row">
                  <button
                    type="button"
                    class="mode-btn"
                    [class.active]="scheduleMode === 'day'"
                    (click)="setScheduleMode('day')"
                  >
                    Day
                  </button>
                  <button
                    type="button"
                    class="mode-btn"
                    [class.active]="scheduleMode === 'week'"
                    (click)="setScheduleMode('week')"
                  >
                    Week
                  </button>
                  <button
                    type="button"
                    class="mode-btn"
                    [class.active]="scheduleMode === 'month'"
                    (click)="setScheduleMode('month')"
                  >
                    Month
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label for="title">Event Title</label>
                <input
                  id="title"
                  type="text"
                  [(ngModel)]="formEvent.title"
                  name="title"
                  [placeholder]="titlePlaceholder"
                  required
                  autofocus
                />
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

              <!-- DAY FORMAT: Date + Start Time & End Time -->
              <ng-container *ngIf="scheduleMode === 'day'">
                <div class="form-group">
                  <label for="dayDate">Day Date</label>
                  <input
                    id="dayDate"
                    type="date"
                    [min]="minSelectableDate"
                    [(ngModel)]="startDate"
                    (ngModelChange)="onDateInputChange()"
                    name="dayDate"
                    required
                  />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label for="startTime">Start Time</label>
                    <input
                      id="startTime"
                      type="time"
                      [min]="minSelectableTime"
                      [(ngModel)]="startTime"
                      name="startTime"
                      required
                    />
                  </div>
                  <div class="form-group">
                    <label for="endTime">End Time</label>
                    <input
                      id="endTime"
                      type="time"
                      [min]="startTime"
                      [(ngModel)]="endTime"
                      name="endTime"
                      required
                    />
                  </div>
                </div>
              </ng-container>

              <!-- WEEK FORMAT: Start/End Date + Optional Start/End Time -->
              <ng-container *ngIf="scheduleMode === 'week'">
                <div class="checkbox-row">
                  <label class="checkbox-label">
                    <input
                      type="checkbox"
                      [(ngModel)]="isAllDay"
                      name="weekAllDay"
                    />
                    <span>All-day week event (no specific hours)</span>
                  </label>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label for="weekStart">Week Start Date</label>
                    <input
                      id="weekStart"
                      type="date"
                      [min]="minSelectableDate"
                      [(ngModel)]="startDate"
                      (ngModelChange)="onWeekStartChange()"
                      name="weekStart"
                      required
                    />
                  </div>
                  <div class="form-group">
                    <label for="weekEnd">Week End Date (+7 Days)</label>
                    <input
                      id="weekEnd"
                      type="date"
                      [min]="startDate || minSelectableDate"
                      [(ngModel)]="endDate"
                      name="weekEnd"
                      required
                    />
                  </div>
                </div>
                <div class="form-row" *ngIf="!isAllDay">
                  <div class="form-group">
                    <label for="weekStartTime">Start Time</label>
                    <input
                      id="weekStartTime"
                      type="time"
                      [min]="minSelectableTime"
                      [(ngModel)]="startTime"
                      name="weekStartTime"
                      required
                    />
                  </div>
                  <div class="form-group">
                    <label for="weekEndTime">End Time</label>
                    <input
                      id="weekEndTime"
                      type="time"
                      [min]="startTime"
                      [(ngModel)]="endTime"
                      name="weekEndTime"
                      required
                    />
                  </div>
                </div>
              </ng-container>

              <!-- MONTH FORMAT: Single Date or Multi-Day Date Range -->
              <div class="form-row" *ngIf="scheduleMode === 'month'">
                <div class="form-group">
                  <label for="monthStart">Date</label>
                  <input
                    id="monthStart"
                    type="date"
                    [min]="minSelectableDate"
                    [(ngModel)]="startDate"
                    (ngModelChange)="onDateInputChange()"
                    name="monthStart"
                    required
                  />
                </div>
                <div class="form-group">
                  <label for="monthEnd">End Date (Optional)</label>
                  <input
                    id="monthEnd"
                    type="date"
                    [min]="startDate || minSelectableDate"
                    [(ngModel)]="endDate"
                    name="monthEnd"
                  />
                </div>
              </div>

              <!-- REPETITIVE EVENT OPTIONS (Create Mode) -->
              <ng-container *ngIf="!isEditMode">
                <div class="form-row">
                  <div class="form-group">
                    <label for="repeatFreq">Repeat</label>
                    <select
                      id="repeatFreq"
                      [(ngModel)]="repeatFrequency"
                      (ngModelChange)="onRepeatFrequencyChange()"
                      name="repeatFreq"
                    >
                      <option value="none">Does not repeat</option>
                      <option value="daily">Every Day</option>
                      <option value="weekly">Every Week</option>
                      <option value="monthly">Every Month</option>
                      <option value="yearly">Every Year</option>
                    </select>
                  </div>
                  <div class="form-group" *ngIf="repeatFrequency !== 'none'">
                    <label for="repeatUntil">Repeat Until</label>
                    <input
                      id="repeatUntil"
                      type="date"
                      [min]="startDate || minSelectableDate"
                      [(ngModel)]="repeatUntil"
                      name="repeatUntil"
                      required
                    />
                  </div>
                </div>
                <div class="repeat-preview" *ngIf="repeatFrequency !== 'none' && generatedOccurrenceCount > 0">
                  🔁 Creates <strong>{{ generatedOccurrenceCount }}</strong> {{ repeatSummaryLabel }}
                </div>
              </ng-container>

              <!-- Validation Alert if Past Date/Time Selected -->
              <div class="validation-error" *ngIf="validationMessage">
                ⚠️ {{ validationMessage }}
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
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="isEditMode ? (isViewMode = true) : closeModal()"
                  >
                    {{ isEditMode ? 'Back' : 'Cancel' }}
                  </button>
                  <button
                    type="submit"
                    class="btn btn-primary"
                    [disabled]="!formEvent.title.trim() || !!validationMessage || isSaving"
                  >
                    {{ isSaving ? 'Saving...' : (isEditMode ? 'Save Changes' : 'Add Event') }}
                  </button>
                </div>
              </div>
            </form>
          </ng-template>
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

    .calendar-card {
      background: #334155;
      border-radius: 16px;
      padding: clamp(0.75rem, 2.5vw, 1.5rem);
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.25);
      border: 1px solid #475569;
      overflow-x: auto;
    }

    /* Gold Buttons */
    .btn {
      padding: 0.6rem 1.15rem;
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

    /* Event Details View */
    .detail-title-wrap {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-width: 0;
    }

    .detail-color-dot {
      width: 14px;
      height: 14px;
      border-radius: 9999px;
      flex-shrink: 0;
      box-shadow: 0 0 0 2px #f1f5f9;
    }

    .event-details-body {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-bottom: 1.35rem;
    }

    .detail-badge-row {
      display: flex;
      gap: 0.45rem;
      flex-wrap: wrap;
    }

    .detail-badge {
      background: #fef9c3;
      color: #854d0e;
      border: 1px solid #fde047;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .detail-badge.secondary {
      background: #f1f5f9;
      color: #475569;
      border-color: #cbd5e1;
    }

    .detail-item {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 0.75rem 0.9rem;
    }

    .detail-label {
      display: block;
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      margin-bottom: 0.25rem;
    }

    .detail-value {
      font-size: 0.93rem;
      font-weight: 500;
      color: #0f172a;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .detail-value.empty-notes {
      color: #94a3b8;
      font-style: italic;
    }

    .validation-error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      font-size: 0.82rem;
      font-weight: 600;
      padding: 0.55rem 0.75rem;
      border-radius: 8px;
    }

    .repeat-preview {
      background: #fefce8;
      border: 1px solid #fde047;
      color: #854d0e;
      font-size: 0.82rem;
      font-weight: 500;
      padding: 0.5rem 0.75rem;
      border-radius: 8px;
    }

    /* Day / Week / Month Format Switcher */
    .mode-toggle-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.45rem;
    }

    .mode-btn {
      padding: 0.55rem 0.5rem;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #334155;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
      transition: all 0.15s ease;
      text-align: center;
    }

    .mode-btn.active {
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
      font-size: 0.84rem;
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
      max-width: 470px;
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
      margin-bottom: 1.15rem;
      gap: 0.75rem;
    }

    .modal-header h2 {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
      word-break: break-word;
    }

    .close-btn {
      background: none;
      border: none;
      font-size: 1.15rem;
      color: #64748b;
      cursor: pointer;
      padding: 6px 10px;
      border-radius: 6px;
      flex-shrink: 0;
    }

    .close-btn:hover {
      background: #f1f5f9;
      color: #0f172a;
    }

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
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
    .form-group input[type="time"],
    .form-group select,
    .form-group textarea {
      width: 100%;
      padding: 0.65rem 0.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-family: inherit;
      font-size: 0.92rem;
      color: #0f172a;
      background-color: #ffffff;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .form-group input:focus,
    .form-group select:focus,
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

      .new-event-btn {
        width: 100%;
        padding: 0.75rem 1rem;
        font-size: 0.95rem;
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
      .form-group select,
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
  private cdr = inject(ChangeDetectorRef);

  isModalOpen = false;
  isViewMode = false;
  isEditMode = false;
  isSaving = false;
  selectedEventId: string | null = null;
  currentCalendarMode: ScheduleMode = 'month';
  activeViewDate = '';
  scheduleMode: ScheduleMode = 'month';
  isAllDay = true;

  repeatFrequency: RepeatFrequency = 'none';
  repeatUntil = '';

  startDate = '';
  endDate = '';
  startTime = '09:00';
  endTime = '10:00';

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

  get minSelectableDate(): string {
    return this.getTodayStr();
  }

  get minSelectableTime(): string | null {
    if (this.startDate === this.getTodayStr()) {
      return this.getCurrentTimeStr();
    }
    return null;
  }

  get generatedOccurrenceCount(): number {
    return this.buildRecurringDates().length;
  }

  get repeatSummaryLabel(): string {
    const count = this.generatedOccurrenceCount;
    const noun = count === 1 ? 'occurrence' : 'occurrences';
    switch (this.repeatFrequency) {
      case 'daily':
        return `${noun} (every day)`;
      case 'weekly':
        return `${noun} (every week)`;
      case 'monthly':
        return `${noun} (every month)`;
      case 'yearly':
        return `${noun} (every year)`;
      default:
        return noun;
    }
  }

  get validationMessage(): string | null {
    if (!this.startDate) return null;
    const today = this.getTodayStr();

    if (this.startDate < today) {
      return 'Events cannot be scheduled on past dates.';
    }

    if (this.endDate && this.endDate < this.startDate) {
      return 'End date cannot be earlier than the start date.';
    }

    if (!this.isEditMode && this.repeatFrequency !== 'none') {
      if (!this.repeatUntil) {
        return 'Please select an end date for the repetition.';
      }
      if (this.repeatUntil < this.startDate) {
        return 'Repeat-until date cannot be earlier than the start date.';
      }
      if (this.generatedOccurrenceCount > 100) {
        return 'Maximum 100 repetitions allowed at once. Choose a closer Repeat Until date.';
      }
    }

    const usesTime =
      this.scheduleMode === 'day' || (this.scheduleMode === 'week' && !this.isAllDay);

    if (usesTime) {
      const nowTime = this.getCurrentTimeStr();
      if (this.startDate === today && this.startTime < nowTime) {
        return `Start time cannot be earlier than the current time (${nowTime}).`;
      }
      if (
        (!this.endDate || this.endDate === this.startDate) &&
        this.endTime &&
        this.endTime <= this.startTime
      ) {
        return 'End time must be after the start time.';
      }
    }

    return null;
  }

  get titlePlaceholder(): string {
    if (this.scheduleMode === 'week') return 'e.g., Sprint 4 Release Week (09:00 - 17:00)';
    if (this.scheduleMode === 'day') return 'e.g., Client Demo (09:00 - 10:00)';
    return 'e.g., Project Deadline or Holiday';
  }

  get scheduleModeLabel(): string {
    if (this.scheduleMode === 'week') return 'Week Schedule';
    if (this.scheduleMode === 'day') return 'Day Schedule';
    return 'Month Schedule';
  }

  get formattedEventWhen(): string {
    if (!this.startDate) return '';
    const formatReadableDate = (dateStr: string) => {
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return dt.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
      });
    };

    const startLabel = formatReadableDate(this.startDate);
    if (this.scheduleMode === 'day') {
      return `${startLabel} • ${this.startTime} – ${this.endTime}`;
    }
    if (this.scheduleMode === 'week') {
      const endLabel = this.endDate ? formatReadableDate(this.endDate) : '';
      const timeSuffix = this.isAllDay ? '' : ` (${this.startTime} – ${this.endTime})`;
      return endLabel ? `${startLabel} → ${endLabel}${timeSuffix}` : `${startLabel}${timeSuffix}`;
    }
    if (this.endDate && this.endDate !== this.startDate) {
      return `${startLabel} → ${formatReadableDate(this.endDate)}`;
    }
    return startLabel;
  }

  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay'
    },
    slotMinTime: '06:00:00',
    slotMaxTime: '23:00:00',
    slotEventOverlap: false,
    nowIndicator: true,
    height: 'auto',
    editable: true,
    selectable: true,
    selectLongPressDelay: 250,
    eventLongPressDelay: 250,
    dayMaxEvents: true,
    events: [],
    selectAllow: (span: DateSpanApi) => this.isSpanInFutureOrPresent(span),
    eventAllow: (dropInfo: DateSpanApi) => this.isSpanInFutureOrPresent(dropInfo),
    datesSet: (info: DatesSetArg) => this.handleDatesSet(info),
    select: (info: DateSelectArg) => this.handleDateSelect(info),
    eventClick: (info: EventClickArg) => this.handleEventClick(info),
    eventDrop: (info: EventDropArg) => this.handleEventDrop(info),
    eventResize: (info: EventResizeDoneArg) => this.handleEventResize(info),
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
      this.cdr.detectChanges();
    });
  }

  private getTodayStr(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private getCurrentTimeStr(): string {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${h}:${min}`;
  }

  private getDefaultFutureTimes(targetDate: string, durationHours = 1): { start: string; end: string } {
    const today = this.getTodayStr();
    if (targetDate > today) {
      return {
        start: '09:00',
        end: durationHours > 1 ? '17:00' : '10:00'
      };
    }

    const now = new Date();
    let startHour = now.getHours();
    let startMin = now.getMinutes() < 30 ? 30 : 0;
    if (startMin === 0) {
      startHour += 1;
    }

    if (startHour >= 23) {
      startHour = 23;
      startMin = 0;
    }

    const endHour = Math.min(23, startHour + durationHours);
    const endMin = endHour === 23 && startHour === 23 ? 59 : startMin;

    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      start: `${pad(startHour)}:${pad(startMin)}`,
      end: `${pad(endHour)}:${pad(endMin)}`
    };
  }

  private isSpanInFutureOrPresent(span: DateSpanApi): boolean {
    const now = new Date();
    if (span.allDay) {
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return span.start >= startOfToday;
    }
    return span.start >= now;
  }

  private formatDateLocal(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private addDays(dateStr: string, days: number): string {
    const baseDate = dateStr.split('T')[0];
    const [y, m, d] = baseDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().split('T')[0];
  }

  private addMonthsClamped(dateStr: string, monthsToAdd: number): string {
    const [y, m, d] = dateStr.split('T')[0].split('-').map(Number);
    const totalMonths = (y * 12 + (m - 1)) + monthsToAdd;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = totalMonths % 12;
    const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(d, daysInTargetMonth);
    const dt = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
    return dt.toISOString().split('T')[0];
  }

  private addYearsClamped(dateStr: string, yearsToAdd: number): string {
    return this.addMonthsClamped(dateStr, yearsToAdd * 12);
  }

  private diffDaysBetween(startStr: string, endStr: string): number {
    const [sy, sm, sd] = startStr.split('T')[0].split('-').map(Number);
    const [ey, em, ed] = endStr.split('T')[0].split('-').map(Number);
    const sUtc = Date.UTC(sy, sm - 1, sd);
    const eUtc = Date.UTC(ey, em - 1, ed);
    return Math.round((eUtc - sUtc) / (1000 * 60 * 60 * 24));
  }

  private buildRecurringDates(): string[] {
    if (!this.startDate) return [];
    if (this.repeatFrequency === 'none' || !this.repeatUntil || this.repeatUntil < this.startDate) {
      return [this.startDate];
    }

    const dates: string[] = [];
    let step = 0;
    const maxCap = 105;

    while (step < maxCap) {
      let current = this.startDate;
      if (this.repeatFrequency === 'daily') {
        current = this.addDays(this.startDate, step);
      } else if (this.repeatFrequency === 'weekly') {
        current = this.addDays(this.startDate, step * 7);
      } else if (this.repeatFrequency === 'monthly') {
        current = this.addMonthsClamped(this.startDate, step);
      } else if (this.repeatFrequency === 'yearly') {
        current = this.addYearsClamped(this.startDate, step);
      }

      if (current > this.repeatUntil) break;
      dates.push(current);
      step++;
    }

    return dates.length > 0 ? dates : [this.startDate];
  }

  private extractTime(isoStr: string, fallback: string): string {
    if (!isoStr || !isoStr.includes('T')) return fallback;
    return isoStr.split('T')[1].slice(0, 5);
  }

  handleDatesSet(info: DatesSetArg): void {
    const today = this.getTodayStr();
    if (info.view.type === 'timeGridDay') {
      this.currentCalendarMode = 'day';
      const viewStart = this.formatDateLocal(info.view.currentStart);
      this.activeViewDate = viewStart < today ? today : viewStart;
    } else if (info.view.type === 'timeGridWeek') {
      this.currentCalendarMode = 'week';
      const viewStart = this.formatDateLocal(info.view.currentStart);
      this.activeViewDate = viewStart < today ? today : viewStart;
    } else {
      this.currentCalendarMode = 'month';
      const viewStart = this.formatDateLocal(info.view.currentStart);
      const viewEnd = this.formatDateLocal(info.view.currentEnd);
      if (today >= viewStart && today < viewEnd) {
        this.activeViewDate = today;
      } else {
        this.activeViewDate = viewStart < today ? today : viewStart;
      }
    }
  }

  setScheduleMode(mode: ScheduleMode): void {
    this.scheduleMode = mode;
    const today = this.getTodayStr();
    if (!this.startDate || this.startDate < today) {
      this.startDate = this.activeViewDate && this.activeViewDate >= today ? this.activeViewDate : today;
    }

    if (mode === 'day') {
      this.isAllDay = false;
      this.endDate = '';
      const times = this.getDefaultFutureTimes(this.startDate, 1);
      if (!this.startTime || (this.startDate === today && this.startTime < this.getCurrentTimeStr())) {
        this.startTime = times.start;
        this.endTime = times.end;
      }
    } else if (mode === 'week') {
      this.isAllDay = false;
      this.endDate = this.addDays(this.startDate, 7);
      const times = this.getDefaultFutureTimes(this.startDate, 8);
      if (!this.startTime || (this.startDate === today && this.startTime < this.getCurrentTimeStr())) {
        this.startTime = times.start;
        this.endTime = times.end;
      }
    } else {
      this.isAllDay = true;
      this.endDate = '';
    }
  }

  onRepeatFrequencyChange(): void {
    const base = this.startDate || this.getTodayStr();
    if (this.repeatFrequency === 'daily') {
      this.repeatUntil = this.addDays(base, 13);
    } else if (this.repeatFrequency === 'weekly') {
      this.repeatUntil = this.addDays(base, 7 * 7);
    } else if (this.repeatFrequency === 'monthly') {
      this.repeatUntil = this.addMonthsClamped(base, 5);
    } else if (this.repeatFrequency === 'yearly') {
      this.repeatUntil = this.addYearsClamped(base, 2);
    } else {
      this.repeatUntil = '';
    }
  }

  onDateInputChange(): void {
    const today = this.getTodayStr();
    if (this.startDate === today && this.startTime < this.getCurrentTimeStr()) {
      const times = this.getDefaultFutureTimes(today, this.scheduleMode === 'week' ? 8 : 1);
      this.startTime = times.start;
      this.endTime = times.end;
    }
    if (this.repeatFrequency !== 'none' && (!this.repeatUntil || this.repeatUntil < this.startDate)) {
      this.onRepeatFrequencyChange();
    }
  }

  onWeekStartChange(): void {
    if (this.scheduleMode === 'week' && this.startDate) {
      this.endDate = this.addDays(this.startDate, 7);
      this.onDateInputChange();
    }
  }

  renderEventContent(arg: EventContentArg) {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    container.style.width = '100%';
    container.style.overflow = 'hidden';
    container.style.color = '#000000';

    const titleSpan = document.createElement('span');
    titleSpan.textContent = arg.timeText ? `${arg.timeText} ${arg.event.title}` : arg.event.title;
    titleSpan.style.color = '#000000';
    titleSpan.style.fontWeight = '600';
    titleSpan.style.overflow = 'hidden';
    titleSpan.style.textOverflow = 'ellipsis';
    titleSpan.style.whiteSpace = 'nowrap';

    container.appendChild(titleSpan);
    return { domNodes: [container] };
  }

  openNewEventModal(): void {
    const mode = this.currentCalendarMode;
    const today = this.getTodayStr();
    const baseDate = this.activeViewDate && this.activeViewDate >= today ? this.activeViewDate : today;
    const defaultTimes = this.getDefaultFutureTimes(baseDate, mode === 'week' ? 8 : 1);

    this.isViewMode = false;
    this.isEditMode = false;
    this.isSaving = false;
    this.selectedEventId = null;
    this.scheduleMode = mode;
    this.repeatFrequency = 'none';
    this.repeatUntil = '';
    this.startDate = baseDate;
    this.endDate = mode === 'week' ? this.addDays(baseDate, 7) : '';
    this.startTime = defaultTimes.start;
    this.endTime = defaultTimes.end;
    this.isAllDay = mode === 'month';

    this.formEvent = {
      title: '',
      start: baseDate,
      end: this.endDate,
      allDay: this.isAllDay,
      description: '',
      color: '#4f46e5'
    };
    this.isModalOpen = true;
    this.cdr.detectChanges();
  }

  handleDateSelect(selectInfo: DateSelectArg): void {
    selectInfo.view.calendar.unselect();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if ((selectInfo.allDay && selectInfo.start < startOfToday) || (!selectInfo.allDay && selectInfo.start < now)) {
      return;
    }

    this.isViewMode = false;
    this.isEditMode = false;
    this.isSaving = false;
    this.selectedEventId = null;
    this.repeatFrequency = 'none';
    this.repeatUntil = '';

    const sDate = selectInfo.startStr.split('T')[0];
    const eDate = selectInfo.endStr.split('T')[0];
    const diffDays = Math.round(
      (new Date(eDate).getTime() - new Date(sDate).getTime()) / (1000 * 60 * 60 * 24)
    );

    if (!selectInfo.allDay) {
      this.isAllDay = false;
      this.startTime = this.extractTime(selectInfo.startStr, '09:00');
      this.endTime = this.extractTime(selectInfo.endStr, '10:00');
      if (diffDays >= 2) {
        this.scheduleMode = 'week';
        this.startDate = sDate;
        this.endDate = eDate;
      } else {
        this.scheduleMode = 'day';
        this.startDate = sDate;
        this.endDate = '';
      }
    } else {
      this.isAllDay = true;
      if (diffDays >= 7) {
        this.scheduleMode = 'week';
        this.startDate = sDate;
        this.endDate = eDate;
      } else {
        this.scheduleMode = this.currentCalendarMode === 'month' ? 'month' : this.currentCalendarMode;
        this.startDate = sDate;
        this.endDate = this.scheduleMode === 'week'
          ? this.addDays(sDate, 7)
          : (diffDays > 1 ? eDate : '');
        if (this.scheduleMode !== 'month') {
          this.isAllDay = false;
        }
      }
      const defaultTimes = this.getDefaultFutureTimes(sDate, this.scheduleMode === 'week' ? 8 : 1);
      this.startTime = defaultTimes.start;
      this.endTime = defaultTimes.end;
    }

    this.formEvent = {
      title: '',
      start: selectInfo.startStr,
      end: selectInfo.endStr,
      allDay: this.isAllDay,
      description: '',
      color: '#4f46e5'
    };
    this.isModalOpen = true;
    this.cdr.detectChanges();
  }

  handleEventClick(clickInfo: EventClickArg): void {
    clickInfo.jsEvent.preventDefault();
    const ev = clickInfo.event;
    this.isViewMode = true;
    this.isEditMode = true;
    this.isSaving = false;
    this.selectedEventId = ev.id;
    this.repeatFrequency = 'none';
    this.repeatUntil = '';

    const sDate = ev.startStr.split('T')[0];
    const eDate = ev.endStr ? ev.endStr.split('T')[0] : '';
    const diffDays = eDate
      ? Math.round((new Date(eDate).getTime() - new Date(sDate).getTime()) / (1000 * 60 * 60 * 24))
      : 1;

    this.isAllDay = ev.allDay;

    if (!ev.allDay) {
      this.startTime = this.extractTime(ev.startStr, '09:00');
      this.endTime = ev.endStr ? this.extractTime(ev.endStr, '10:00') : '10:00';
      if (diffDays >= 2) {
        this.scheduleMode = 'week';
        this.startDate = sDate;
        this.endDate = eDate;
      } else {
        this.scheduleMode = 'day';
        this.startDate = sDate;
        this.endDate = '';
      }
    } else {
      this.scheduleMode = diffDays >= 7 ? 'week' : 'month';
      this.startDate = sDate;
      this.endDate = eDate;
      this.startTime = '09:00';
      this.endTime = '17:00';
    }

    this.formEvent = {
      title: ev.title,
      start: ev.startStr,
      end: ev.endStr || '',
      allDay: ev.allDay,
      description: ev.extendedProps['description'] || '',
      color: ev.backgroundColor || ev.extendedProps['color'] || '#4f46e5'
    };
    this.isModalOpen = true;
    this.cdr.detectChanges();
  }

  switchToEditMode(): void {
    this.isViewMode = false;
  }

  private buildPayloadForStartDate(occurrenceStartDate: string): CalendarEvent {
    let startPayload = occurrenceStartDate;
    let endPayload: string | undefined;
    let finalAllDay = true;

    if (this.scheduleMode === 'day') {
      finalAllDay = false;
      const sTime = this.startTime || '09:00';
      const eTime = this.endTime || '10:00';
      startPayload = `${occurrenceStartDate}T${sTime}:00`;
      endPayload = `${occurrenceStartDate}T${eTime}:00`;
    } else if (this.scheduleMode === 'week') {
      const spanDays = this.endDate
        ? Math.max(1, this.diffDaysBetween(this.startDate, this.endDate))
        : 7;
      const targetEndDate = this.addDays(occurrenceStartDate, spanDays);
      if (this.isAllDay) {
        finalAllDay = true;
        startPayload = occurrenceStartDate;
        endPayload = targetEndDate;
      } else {
        finalAllDay = false;
        const sTime = this.startTime || '09:00';
        const eTime = this.endTime || '17:00';
        startPayload = `${occurrenceStartDate}T${sTime}:00`;
        endPayload = `${targetEndDate}T${eTime}:00`;
      }
    } else {
      finalAllDay = true;
      startPayload = occurrenceStartDate;
      if (this.endDate && this.endDate > this.startDate) {
        const spanDays = this.diffDaysBetween(this.startDate, this.endDate);
        endPayload = this.addDays(occurrenceStartDate, spanDays);
      }
    }

    return {
      title: this.formEvent.title.trim(),
      start: startPayload,
      end: endPayload,
      allDay: finalAllDay,
      description: this.formEvent.description || '',
      color: this.formEvent.color || '#4f46e5'
    };
  }

  saveEvent(): void {
    if (!this.formEvent.title.trim() || !this.startDate || this.validationMessage || this.isSaving) return;

    this.isSaving = true;

    if (this.isEditMode && this.selectedEventId) {
      const payload = this.buildPayloadForStartDate(this.startDate);
      this.eventService.updateEvent(this.selectedEventId, payload).subscribe({
        next: () => {
          this.isSaving = false;
          this.closeModal();
          this.cdr.detectChanges();
          this.loadEvents();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.detectChanges();
        }
      });
    } else {
      const occurrenceDates = this.buildRecurringDates();
      const requests = occurrenceDates.map((dateStr) =>
        this.eventService.createEvent(this.buildPayloadForStartDate(dateStr))
      );

      forkJoin(requests).subscribe({
        next: () => {
          this.isSaving = false;
          this.closeModal();
          this.cdr.detectChanges();
          this.loadEvents();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.detectChanges();
        }
      });
    }
  }

  deleteCurrentEvent(): void {
    if (!this.selectedEventId) return;
    if (confirm(`Remove "${this.formEvent.title}"?`)) {
      this.eventService.deleteEvent(this.selectedEventId).subscribe(() => {
        this.closeModal();
        this.cdr.detectChanges();
        this.loadEvents();
      });
    }
  }

  handleEventDrop(dropInfo: EventDropArg): void {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const evStart = dropInfo.event.start;

    if (!evStart || (dropInfo.event.allDay && evStart < startOfToday) || (!dropInfo.event.allDay && evStart < now)) {
      dropInfo.revert();
      return;
    }

    const { id, startStr, endStr, allDay } = dropInfo.event;
    this.eventService.updateEvent(id, {
      start: startStr,
      end: endStr || undefined,
      allDay
    }).subscribe({
      error: () => dropInfo.revert()
    });
  }

  handleEventResize(resizeInfo: EventResizeDoneArg): void {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const evStart = resizeInfo.event.start;

    if (!evStart || (resizeInfo.event.allDay && evStart < startOfToday) || (!resizeInfo.event.allDay && evStart < now)) {
      resizeInfo.revert();
      return;
    }

    const { id, startStr, endStr, allDay } = resizeInfo.event;
    this.eventService.updateEvent(id, {
      start: startStr,
      end: endStr || undefined,
      allDay
    }).subscribe({
      error: () => resizeInfo.revert()
    });
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.isViewMode = false;
    this.isSaving = false;
  }
}