import { BST_ASSIGNMENT } from "./bst";
import { BINARY_SEARCH_ASSIGNMENT } from "./binarySearch";
import type { Assignment } from "../../types/own";

export const ASSIGNMENTS: Assignment[] = [BST_ASSIGNMENT, BINARY_SEARCH_ASSIGNMENT];

export function getAssignmentById(id: string): Assignment {
  return ASSIGNMENTS.find((a) => a.id === id) ?? ASSIGNMENTS[0];
}

export function getStarterCodeMap(): Record<string, string> {
  return Object.fromEntries(ASSIGNMENTS.map((a) => [a.id, a.starterCode]));
}
