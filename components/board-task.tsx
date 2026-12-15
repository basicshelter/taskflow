"use client";

import { useSortable } from "@dnd-kit/react/sortable";
import { useCallback } from "react";
import styles from "@/app/home.module.scss";
import type { ProjectTask } from "@/interfaces/project.interfaces";

export const BoardTask = ({
  index,
  task,
  onClick,
  disabled,
}: {
  index: number;
  task: ProjectTask;
  onClick: (task: ProjectTask) => void;
  disabled: boolean;
}) => {
  const { ref, handleRef, isDragging } = useSortable({
    id: task.id,
    index,
    type: "item",
    accept: "item",
    group: task.status,
    disabled,
  });
  
  const sortableRef = useCallback(
    (element: HTMLLIElement | null) => {
      ref(element);
      handleRef(element);
    },
    [handleRef, ref],
  );

  return (
    <li ref={sortableRef} className="item" data-dragging={isDragging}>
      <button
        className={styles.taskCard}
        onClick={() => void onClick(task)}
        type="button"
      >
        <h3>{task.title}</h3>
        {task.description && <p>{task.description}</p>}
      </button>
    </li>
  );
};
