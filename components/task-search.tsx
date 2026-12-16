"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import styles from "@/app/home.module.scss";
import { TaskSearchSuggestions } from "@/components/task-search-suggestions";
import type { TaskSearchSuggestion } from "@/interfaces/task-search.interface";

export const TaskSearch = () => {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<TaskSearchSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setQuery("");
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", handleOutsideClick);
  }, [isOpen]);

  useEffect(() => {
    const trimmedQuery = query.trim();

    if (!isOpen || !trimmedQuery) {
      setSuggestions([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setSuggestions([]);
    setError(null);
    setIsLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setIsLoading(true);
      try {
        const response = await fetch(
          `/api/v1/tasks/search?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error("Could not load task suggestions. Try again.");
        }
        const results: TaskSearchSuggestion[] = await response.json();
        setSuggestions(results);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load task suggestions. Try again.",
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [isOpen, query]);

  const openSearch = () => {
    setIsOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.currentTarget.value);
  };

  const selectSuggestion = (suggestion: TaskSearchSuggestion) => {
    setIsOpen(false);
    setQuery("");
    router.push(
      `/projects/${suggestion.projectId}?taskId=${encodeURIComponent(suggestion.id)}`,
    );
  };

  return (
    <div className={styles.taskSearch} ref={containerRef}>
      {isOpen ? (
        <div className={styles.taskSearchExpanded}>
          <label className={styles.visuallyHidden} htmlFor="global-task-search">
            Search tasks
          </label>
          <input
            autoComplete="off"
            id="global-task-search"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setIsOpen(false);
                setQuery("");
              }
            }}
            onChange={handleChange}
            placeholder="Search tasks..."
            ref={inputRef}
            type="search"
            value={query}
          />
          {query.trim() && (
            <TaskSearchSuggestions
              error={error}
              isLoading={isLoading}
              onSelect={selectSuggestion}
              suggestions={suggestions}
            />
          )}
        </div>
      ) : (
        <button
          aria-label="Search tasks"
          aria-expanded={isOpen}
          className={styles.taskSearchToggle}
          onClick={openSearch}
          type="button"
        >
          <svg
            aria-hidden="true"
            fill="none"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4.5 4.5" />
          </svg>
        </button>
      )}
    </div>
  );
};
