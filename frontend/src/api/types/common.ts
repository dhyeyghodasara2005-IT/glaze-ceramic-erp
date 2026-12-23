// TypeScript copies of the backend DTOs (the Java records in */dto/).
// When you change a Java record, change the matching type here.

export interface ApiError {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  fieldErrors?: Record<string, string>
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
