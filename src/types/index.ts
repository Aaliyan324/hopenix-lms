export type Role = 'ADMIN' | 'EDITOR';
export type MediaType = 'IMAGE' | 'VIDEO' | 'PDF' | 'YOUTUBE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  _count?: {
    permissions?: number;
  };
}

export interface Media {
  id: string;
  lessonId: string;
  type: MediaType;
  url: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: string;
}

export interface LessonEditorPermission {
  id: string;
  lessonId: string;
  userId: string;
  createdAt: string;
  user?: User;
}

export interface ClassGrade {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  bookId?: string;
  title: string;
  slug: string;
  description?: string | null;
  content?: string | null;
  youtubeUrl?: string | null;
  youtubeVideoId?: string | null;
  lessonNumber: number;
  readingTime?: string | null;
  order: number;
  published: boolean;
  qrLogo?: string | null;
  qrCodeData?: string | null;
  qrCodeUrl?: string | null;
  qrGeneratedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  media?: Media[];
  permissions?: LessonEditorPermission[];
  course?: {
    id: string;
    title: string;
    slug: string;
    published?: boolean;
    companyName?: string | null;
  };
  book?: {
    id: string;
    title: string;
    slug: string;
    published?: boolean;
    companyName?: string | null;
  };
}

export interface Book {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription?: string | null;
  author?: string | null;
  coverImage?: string | null;
  thumbnail?: string | null;
  category?: string | null;
  publicationYear?: number | null;
  isbn?: string | null;
  language?: string | null;
  readingLevel?: string | null;
  classGradeId?: string | null;
  classGrade?: ClassGrade | null;
  subjectId?: string | null;
  subject?: Subject | null;
  featured?: boolean;
  published: boolean;
  qrLogo?: string | null;
  qrCodeData?: string | null;
  qrCodeUrl?: string | null;
  qrGeneratedAt?: string | null;
  readingTime?: string | null;
  companyName?: string | null;
  createdAt: string;
  updatedAt: string;
  lessons?: Lesson[];
  totalLessons?: number;
  _count?: {
    lessons?: number;
  };
}

// Alias for backward compatibility
export type Course = Book;

// BookAccess removed - no longer needed without student access control

export interface AuditLog {
  id: string;
  userId?: string | null;
  user?: User | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: string | null;
  createdAt: string;
}

export interface DashboardStats {
  totalBooks: number;
  totalLessons: number;
  totalEditors: number;
  publishedBooks: number;
  publishedLessons: number;
  totalCourses?: number;
  publishedCourses?: number;
}
