export interface Student {
  rowNumber: number;
  enrNo: string;
  studentName: string;
  parentContact: string;
  assignedAssociate: string;
}

export interface FeedbackEntry {
  rowNumber: number;
  recordId: string;
  month: string;
  studentName: string;
  enrNo: string;
  parentContact: string;
  feedbackDate: string;
  detailedFeedback: string;
  sentiment: string;
  negatives: string;
  concernCategory: string;
  priority: string;
  assignedAssociate: string;
  followUpDate: string;
  feedbackStatus: string;
  escalatedTo: string;
  comments: string;
}

export interface MasterData {
  sentiments: string[];
  feedbackStatuses: string[];
  priorities: string[];
  concernCategories: string[];
  assignedAssociates: string[];
}

export interface CreateFeedbackPayload {
  month: string;
  enrNo: string;
  feedbackDate: string;
  detailedFeedback: string;
  sentiment: string;
  negatives: string;
  concernCategory: string;
  priority: string;
  followUpDate: string;
  feedbackStatus: string;
  escalatedTo: string;
  comments: string;
}

export interface UpdateFeedbackPayload extends CreateFeedbackPayload {
  rowNumber: number;
}

export interface CreateStudentPayload {
  enrNo: string;
  studentName: string;
  parentContact: string;
  assignedAssociate: string;
}
