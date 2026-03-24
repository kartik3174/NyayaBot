import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getUserId() {
  if (typeof window === 'undefined') return 'anonymous';
  let id = localStorage.getItem('nyayamitra_user_id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('nyayamitra_user_id', id);
  }
  return id;
}
