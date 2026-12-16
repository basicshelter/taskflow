"use client";

import styles from "@/app/home.module.scss";
import { taskStatusLabels } from "@/interfaces/project.interface";
import type { TaskSearchSuggestion } from "@/interfaces/task-search.interface";

type TaskSearchSuggestionsProps = {
  suggestions: TaskSearchSuggestion[];
  isLoading: boolean;
  error: string | null;
  onSelect: (suggestion: TaskSearchSuggestion) => void;
};

export const TaskSearchSuggestions = ({
  suggestions,
  isLoading,
  error,
  onSelect,
}: TaskSearchSuggestionsProps) => (
  <div className={styles.taskSearchSuggestions}>
    {isLoading ? (
      <p className={styles.taskSearchMessage} role="status">
        Searching tasks...
      </p>
    ) : error ? (
      <p className={styles.taskSearchError} role="alert">
        {error}
      </p>
    ) : suggestions.length > 0 ? (
      <div aria-label="Task search suggestions" role="listbox">
        {suggestions.map((suggestion) => (
          <button
            aria-label={`${suggestion.title}, ${suggestion.workspaceName}, ${suggestion.projectName}, ${taskStatusLabels[suggestion.status]}`}
            className={styles.taskSearchSuggestion}
            key={suggestion.id}
            onClick={() => onSelect(suggestion)}
            role="option"
            type="button"
          >
            <span className={styles.taskSearchSuggestionTitle}>
              {suggestion.title}
            </span>
            <span className={styles.taskSearchSuggestionContext}>
              {suggestion.workspaceName} / {suggestion.projectName}
            </span>
            <span className={styles.taskSearchSuggestionStatus}>
              {taskStatusLabels[suggestion.status]}
            </span>
          </button>
        ))}
      </div>
    ) : (
      <p className={styles.taskSearchMessage}>No matching tasks.</p>
    )}
  </div>
);
