"use client";

import { CollisionPriority } from "@dnd-kit/abstract";
import { useDroppable } from "@dnd-kit/react";
import styles from "@/app/home.module.scss";
import type { TaskStatus } from "@/generated/prisma/enums";
import {
  type ProjectTask,
  taskStatusLabels,
} from "@/interfaces/project.interfaces";
import { BoardTask } from "./board-task";

type BoardColumnProps = {
  status: TaskStatus;
  tasks: ProjectTask[];
  onTaskClick: (task: ProjectTask) => void;
  isReordering: boolean;
};
export const BoardColumn = ({
  status,
  tasks,
  onTaskClick,
  isReordering,
}: BoardColumnProps) => {
  const { ref } = useDroppable({
    id: status,
    type: "column",
    accept: ["item"],
    collisionPriority: CollisionPriority.Low,
  });

  return (
    <section
      className={styles.boardColumn}
      key={status}
      aria-labelledby={`status-${status}`}
    >
      <header className={styles.boardColumnHeader}>
        <h2 id={`status-${status}`}>{taskStatusLabels[status]}</h2>
        <span>{tasks.length}</span>
      </header>
      <div ref={ref} className={styles.taskListContainer}>
        {tasks.length > 0 ? (
          <ul className={styles.taskList}>
            {tasks.map((task, index) => (
              <BoardTask
                key={task.id}
                index={index}
                task={task}
                onClick={onTaskClick}
                disabled={isReordering}
              />
            ))}
          </ul>
        ) : (
          <p className={styles.emptyColumn}>No tasks yet.</p>
        )}
      </div>
    </section>
  );
};
