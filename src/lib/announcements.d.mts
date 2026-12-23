/** announcements.mjs 的类型声明：后台接口和归档页都用这一份。 */

export type AnnouncementState = 'live' | 'scheduled' | 'ended' | 'off';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  image: string;
  url: string;
  urlLabel: string;
  pinned: boolean;
  startAt: string;
  endAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementRuntimeItem extends Omit<Announcement, 'updatedAt'> {
  state: AnnouncementState;
}

export interface AnnouncementPayload {
  version: number;
  updatedAt: string;
  items: AnnouncementRuntimeItem[];
}

export const BODY_LIMIT: number;
export function normalizeAnnouncement(raw?: Record<string, unknown>): Announcement | null;
export function normalizeList(list?: unknown): Announcement[];
export function announcementState(item: Announcement, now?: Date): AnnouncementState;
export function isLive(item: Announcement, now?: Date): boolean;
export function sortAnnouncements(items: Announcement[], now?: Date): Announcement[];
export function liveAnnouncements(items: Announcement[], now?: Date): Announcement[];
export function buildAnnouncementPayload(
  items: Announcement[],
  options?: { now?: Date },
): AnnouncementPayload;
export function readAnnouncementFile(file?: string): Announcement[];
