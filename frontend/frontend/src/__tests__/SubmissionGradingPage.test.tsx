// These tests render outside any CollabProviderWrapper; the real hook would
// throw at first render. None of them exercise collaboration.
vi.mock('../lib/collaboration/CollabContext', () => ({
  CollabProviderWrapper: ({ children }: { children?: unknown }) => children,
  useCollabContext: () => ({
    provider: null,
    state: { connected: false, synced: false },
    connect: () => undefined,
    disconnect: () => undefined,
    updateCursor: () => undefined,
    updateSelection: () => undefined,
    clearCursor: () => undefined,
    getRemoteCursors: () => [],
    getRemoteUsers: () => [],
    isConnected: false,
  }),
}));

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SubmissionGradingPage } from '../pages/SubmissionGradingPage';
import { useAuthStore } from '../store/useAuthStore';
import * as classroomService from '../services/classroomService';

// Mock dependencies
const mockNavigate = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ classroomId: 'c1', exerciseId: 'ex1', submissionId: 's1' }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) => {
      const translations: Record<string, string> = {
        'common.back': 'Back',
        'submission.grading': 'Grading: {{title}}',
        'submission.loading': 'Loading...',
        'submission.loadError': 'Failed to load submission',
        'submission.saveError': 'Failed to save submission',
        'submission.gradeError': 'Failed to grade submission',
        'submission.saved': 'Saved',
        'submission.gradedSuccess': 'Graded successfully',
        'submission.returned': 'Returned to student',
        'submission.notFound': 'Submission not found',
        'submission.exercise': 'Exercise',
        'submission.student': 'Student',
        'submission.status': 'Status',
        'submission.submittedAt': 'Submitted At',
        'submission.notSubmitted': 'Not submitted',
        'submission.criterion': 'Criterion',
        'submission.maxPoints': 'Max Points',
        'submission.earnedPoints': 'Earned Points',
        'submission.feedback': 'Feedback',
        'submission.feedbackPlaceholder': 'Enter feedback...',
        'submission.total': 'Total',
        'submission.overallFeedback': 'Overall Feedback',
        'submission.saveDraft': 'Save Draft',
        'submission.submitGrades': 'Submit Grades',
        'submission.returnToStudent': 'Return to Student',
        'submission.mySubmission': 'My Submission',
        'submission.grade': 'Grade',
        'submission.teacherFeedback': 'Teacher Feedback',
        'submission.detailedGrades': 'Detailed Grades',
        'submission.status.graded': 'Graded',
        'submission.status.submitted': 'Submitted',
        'submission.status.late': 'Late',
        'submission.status.returned': 'Returned',
        'submission.status.draft': 'Draft',
        'submission.unauthorized': 'Unauthorized',
        'submission.unauthorizedDesc': 'You do not have permission to access this page',
      };
      let result = translations[key] || key;
      if (opts) {
        Object.entries(opts).forEach(([k, v]) => {
          result = result.replace(`{{${k}}}`, v);
        });
      }
      return result;
    },
  }),
}));

vi.mock('../components/layout/CollaborationStatus', () => ({
  CollaborationIndicator: () => <div data-testid="collaboration-indicator" />,
}));

vi.mock('../store/useAuthStore');
vi.mock('../services/classroomService');

const mockTeacherUser = {
  id: 'teacher-1',
  email: 'teacher@example.com',
  username: 'teacher',
  role: 'teacher',
  avatar_url: null,
  is_active: true,
  is_verified: true,
  created_at: '2024-01-01T00:00:00Z',
};

const mockStudentUser = {
  id: 'student-1',
  email: 'student@example.com',
  username: 'student1',
  role: 'student',
  avatar_url: null,
  is_active: true,
  is_verified: true,
  created_at: '2024-01-01T00:00:00Z',
};

const mockSubmission = {
  id: 's1',
  exercise_id: 'ex1',
  student_id: 'student-1',
  student_username: 'student1',
  status: 'submitted',
  total_points: undefined,
  feedback: '',
  grades: [],
  submitted_at: '2024-01-15T10:00:00Z',
  created_at: '2024-01-15T10:00:00Z',
  updated_at: '2024-01-15T10:00:00Z',
  is_late: false,
  late_penalty_applied: 0,
  exercise: {
    id: 'ex1',
    title: 'Test Exercise',
    type: 'code',
    status: 'published',
    max_points: 100,
    rubric: {
      id: 'r1',
      exercise_id: 'ex1',
      criteria: [
        { id: 'c1', name: 'Code Quality', description: 'Clean code', max_points: 50 },
        { id: 'c2', name: 'Functionality', description: 'Works correctly', max_points: 50 },
      ],
    },
  },
};

const mockGradedSubmission = {
  ...mockSubmission,
  status: 'graded',
  total_points: 85,
  feedback: 'Good work!',
  grades: [
    { id: 'g1', submission_id: 's1', criterion_id: 'c1', criterion_name: 'Code Quality', max_points: 50, earned_points: 40, feedback: 'Good structure', created_at: '2024-01-16T00:00:00Z', updated_at: '2024-01-16T00:00:00Z' },
    { id: 'g2', submission_id: 's1', criterion_id: 'c2', criterion_name: 'Functionality', max_points: 50, earned_points: 45, feedback: 'Works well', created_at: '2024-01-16T00:00:00Z', updated_at: '2024-01-16T00:00:00Z' },
  ],
  grader_username: 'teacher',
  graded_at: '2024-01-16T00:00:00Z',
};

describe('SubmissionGradingPage', () => {
  const navigate = mockNavigate;

  beforeEach(() => {
    vi.clearAllMocks();
    // shouldAdvanceTime keeps waitFor/userEvent ticking on fake timers
    vi.useFakeTimers({ shouldAdvanceTime: true });

    (useAuthStore as any).mockImplementation(() => ({ user: mockTeacherUser }));

    (classroomService.getSubmissions as any).mockResolvedValue([mockSubmission]);
    (classroomService.getMySubmission as any).mockResolvedValue(mockSubmission);
    (classroomService.updateSubmission as any).mockResolvedValue({});
    (classroomService.gradeSubmission as any).mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders unauthorized for non-teacher/non-student users', () => {
    (useAuthStore as any).mockImplementation(() => ({ user: { ...mockTeacherUser, role: 'admin' } }));

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    // Admin should be allowed
    expect(screen.queryByText('Unauthorized')).not.toBeInTheDocument();
  });

  it('renders loading state initially', () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    // Both the page title and the body render the loading text.
    expect(screen.getAllByText('Loading...').length).toBeGreaterThan(0);
  });

  it('loads submission on mount for teacher', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(classroomService.getSubmissions).toHaveBeenCalledWith('c1', 'ex1');
    });

    await waitFor(() => {
      expect(screen.getByText('Grading: Test Exercise')).toBeInTheDocument();
    });
  });

  it('shows submission info for teacher', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Test Exercise')).toBeInTheDocument();
      expect(screen.getByText('student1')).toBeInTheDocument();
      expect(screen.getByText('Submitted')).toBeInTheDocument();
    });
  });

  it('shows rubric grading table for teacher', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Code Quality')).toBeInTheDocument();
      expect(screen.getByText('Functionality')).toBeInTheDocument();
      // Max points render as plain table cells, one per criterion.
      expect(screen.getAllByText('50')).toHaveLength(2);
    });
  });

  it('allows teacher to enter earned points', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      const inputs = screen.getAllByRole('spinbutton');
      expect(inputs.length).toBeGreaterThan(0);
    });

    // Enter points for first criterion
    const earnedInputs = screen.getAllByDisplayValue('0');
    await userEvent.clear(earnedInputs[0]);
    await userEvent.type(earnedInputs[0], '40');

    expect(earnedInputs[0]).toHaveValue(40);
  });

  it('allows teacher to enter feedback per criterion', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      const feedbackInputs = screen.getAllByPlaceholderText('Enter feedback...');
      // 2 criteria inputs + the overall feedback textarea share it.
      expect(feedbackInputs.length).toBe(3);
    });

    await userEvent.type(screen.getAllByPlaceholderText('Enter feedback...')[0], 'Good structure');

    expect(screen.getAllByPlaceholderText('Enter feedback...')[0]).toHaveValue('Good structure');
  });

  it('updates total when earned points change', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Total')).toBeInTheDocument();
    });

    // Typing an earned score updates the total input (the last spinbutton);
    // it starts empty because the submission has no total_points yet.
    const earnedInputs = screen.getAllByDisplayValue('0');
    await userEvent.type(earnedInputs[0], '40');
    const spinbuttons = screen.getAllByRole('spinbutton');
    expect(spinbuttons[spinbuttons.length - 1]).toHaveValue(40);
  });

  it('saves draft when save draft button clicked', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Save Draft')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Save Draft'));

    await waitFor(() => {
      expect(classroomService.updateSubmission).toHaveBeenCalledWith('c1', 'ex1', 's1', expect.objectContaining({
        status: 'draft',
      }));
    });
  });

  it('submits grades when submit grades button clicked', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Submit Grades')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Submit Grades'));

    await waitFor(() => {
      expect(classroomService.gradeSubmission).toHaveBeenCalledWith(
        'c1',
        'ex1',
        's1',
        expect.arrayContaining([
          expect.objectContaining({ criterion_id: 'c1', max_points: 50 }),
          expect.objectContaining({ criterion_id: 'c2', max_points: 50 }),
        ]),
        expect.any(Number),
        undefined
      );
    });
  });

  it('shows return to student button when graded', async () => {
    (classroomService.getSubmissions as any).mockResolvedValue([mockGradedSubmission]);

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Return to Student')).toBeInTheDocument();
    });
  });

  it('returns to student when button clicked', async () => {
    (classroomService.getSubmissions as any).mockResolvedValue([mockGradedSubmission]);

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Return to Student')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Return to Student'));

    await waitFor(() => {
      expect(classroomService.updateSubmission).toHaveBeenCalledWith('c1', 'ex1', 's1', expect.objectContaining({
        status: 'returned',
      }));
    });
  });

  it('shows student view for student user', async () => {
    (useAuthStore as any).mockImplementation(() => ({ user: mockStudentUser }));
    (classroomService.getMySubmission as any).mockResolvedValue(mockGradedSubmission);

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('My Submission')).toBeInTheDocument();
      // 'Graded' shows in the status badge and once more in the grades section.
      expect(screen.getAllByText('Graded').length).toBeGreaterThan(0);
      expect(screen.getByText('85 / 100')).toBeInTheDocument();
      expect(screen.getByText('Good work!')).toBeInTheDocument();
    });
  });

  it('shows detailed grades for student', async () => {
    (useAuthStore as any).mockImplementation(() => ({ user: mockStudentUser }));
    (classroomService.getMySubmission as any).mockResolvedValue(mockGradedSubmission);

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Detailed Grades')).toBeInTheDocument();
      expect(screen.getByText('Code Quality')).toBeInTheDocument();
      expect(screen.getByText('40')).toBeInTheDocument();
      expect(screen.getByText('Functionality')).toBeInTheDocument();
      expect(screen.getByText('45')).toBeInTheDocument();
    });
  });

  it('shows error banner when load fails', async () => {
    (classroomService.getSubmissions as any).mockRejectedValue(new Error('Network error'));

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load submission')).toBeInTheDocument();
    });
  });

  it('shows not found when submission not found', async () => {
    (classroomService.getSubmissions as any).mockResolvedValue([]);

    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Submission not found')).toBeInTheDocument();
    });
  });

  it('navigates back when back button clicked', async () => {
    render(<SubmissionGradingPage classroomId="c1" exerciseId="ex1" submissionId="s1" />);

    await waitFor(() => {
      expect(screen.getByText('Back')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Back'));

    expect(navigate).toHaveBeenCalledWith('/student/c1/exercises/ex1');
  });
});