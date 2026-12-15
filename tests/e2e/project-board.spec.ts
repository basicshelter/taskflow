import { expect, test } from "@playwright/test";

test("moves a task across columns and saves its status and destination position", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  let reorderRequest: {
    status: string;
    taskIds: string[];
    movedTask?: { id: string; fromStatus: string };
  } | null = null;
  await page.route(
    "**/api/v1/projects/project-1/tasks/reorder",
    async (route) => {
      reorderRequest = route.request().postDataJSON() as {
        status: string;
        taskIds: string[];
        movedTask?: { id: string; fromStatus: string };
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ taskIds: reorderRequest.taskIds }),
      });
    },
  );
  await page.goto("/?story=project/board");

  const source = await page
    .getByRole("region", { name: "In progress" })
    .getByRole("heading", { name: "Build layout" })
    .locator("..")
    .boundingBox();
  const destination = await page
    .getByRole("region", { name: "Done" })
    .getByRole("heading", { name: "Publish site" })
    .locator("..")
    .boundingBox();
  const publishTask = page
    .getByRole("region", { name: "Done" })
    .getByRole("heading", { name: "Publish site" })
    .locator("..");
  if (!source || !destination) {
    throw new Error("The source and destination tasks should be visible.");
  }

  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    destination.x + destination.width / 2,
    destination.y + 2,
    { steps: 8 },
  );
  await expect
    .poll(async () => (await publishTask.boundingBox())?.y)
    .toBeGreaterThan(destination.y);
  await page.mouse.up();

  await expect(
    page
      .getByRole("region", { name: "Done" })
      .getByRole("heading", { name: "Build layout" }),
  ).toBeVisible();
  await expect
    .poll(() => reorderRequest)
    .toEqual({
      status: "DONE",
      taskIds: ["task-2", "task-4"],
      movedTask: { id: "task-2", fromStatus: "IN_PROGRESS" },
    });
  expect(pageErrors).toEqual([]);
});

test("reorders tasks within a status column and saves the new order", async ({
  page,
}) => {
  let reorderRequest: { status: string; taskIds: string[] } | null = null;
  await page.route(
    "**/api/v1/projects/project-1/tasks/reorder",
    async (route) => {
      reorderRequest = route.request().postDataJSON() as {
        status: string;
        taskIds: string[];
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ taskIds: reorderRequest.taskIds }),
      });
    },
  );
  await page.goto("/?story=project/board");

  const column = page.getByRole("region", { name: "To do" });
  const tasks = column.locator("ul > li");
  await expect(tasks).toHaveCount(2);
  const source = await tasks.nth(1).boundingBox();
  const target = await tasks.nth(0).boundingBox();
  if (!source || !target) {
    throw new Error("Both task cards should be visible before sorting.");
  }

  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();

  await expect(tasks.nth(0)).toContainText("Plan launch");
  await expect
    .poll(() => reorderRequest)
    .toEqual({ status: "TODO", taskIds: ["task-5", "task-1"] });
});

test("groups tasks into their status columns and collapses the project header", async ({
  page,
}) => {
  await page.goto("/?story=project/board");

  const columns = [
    ["To do", "Write copy"],
    ["In progress", "Build layout"],
    ["In review", "Review design"],
    ["Done", "Publish site"],
  ];

  for (const [status, task] of columns) {
    const column = page.getByRole("region", { name: status });
    await expect(column.getByRole("heading", { name: status })).toBeVisible();
    await expect(column.getByRole("heading", { name: task })).toBeVisible();
  }

  const updatePayloads: Record<string, unknown>[] = [];
  await page.route("**/api/v1/tasks/task-2", async (route) => {
    if (route.request().method() === "PATCH") {
      updatePayloads.push(
        route.request().postDataJSON() as Record<string, unknown>,
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({}),
      });
      return;
    }

    await route.fulfill({ status: 204 });
  });

  await page.getByRole("button", { name: "Build layout" }).click();
  const taskDialog = page.getByRole("dialog");
  await expect(taskDialog).toHaveAccessibleName("Build layout");
  await expect(
    taskDialog.getByRole("textbox", { name: "Description" }),
  ).toHaveValue("Build the responsive page layout.");
  await expect(taskDialog.getByLabel("Status")).toHaveValue("IN_PROGRESS");
  await expect(taskDialog.getByLabel("Priority")).toHaveValue("HIGH");
  await expect(taskDialog.locator("p")).toHaveText("Alex");
  await expect(taskDialog.getByLabel("Assignee")).toHaveValue("user-2");
  await expect(taskDialog.getByLabel("Due date")).toHaveValue("2026-11-15");
  const taskMain = taskDialog.getByRole("region", {
    name: "Task title and description",
  });
  const taskSidebar = taskDialog.getByRole("complementary", {
    name: "Task information",
  });
  const mainBounds = await taskMain.boundingBox();
  const sidebarBounds = await taskSidebar.boundingBox();
  const dialogBounds = await taskDialog.boundingBox();
  const viewport = page.viewportSize();
  if (!mainBounds || !sidebarBounds || !dialogBounds || !viewport) {
    throw new Error("Task details layout should be visible in the viewport.");
  }
  expect(sidebarBounds.x).toBeGreaterThan(mainBounds.x + mainBounds.width);
  expect(
    Math.abs(dialogBounds.x + dialogBounds.width / 2 - viewport.width / 2),
  ).toBeLessThan(2);
  expect(
    Math.abs(dialogBounds.y + dialogBounds.height / 2 - viewport.height / 2),
  ).toBeLessThan(2);
  const closeBounds = await taskDialog
    .getByRole("button", { name: "Close task details" })
    .boundingBox();
  if (!closeBounds) {
    throw new Error("Task details close button should be visible.");
  }
  expect(closeBounds.x).toBeGreaterThan(
    dialogBounds.x + dialogBounds.width - 80,
  );
  expect(closeBounds.y).toBeLessThan(dialogBounds.y + 55);

  await page.mouse.click(5, 5);
  await expect(taskDialog).not.toBeVisible();
  await page.getByRole("button", { name: "Build layout" }).click();
  const reopenedTaskDialog = page.getByRole("dialog");
  await expect(reopenedTaskDialog).toHaveAccessibleName("Build layout");

  const titleField = reopenedTaskDialog.getByRole("textbox", {
    name: "Title",
  });
  await titleField.fill("Build layout improved");
  await titleField.evaluate((element) => {
    if (element instanceof HTMLElement) element.blur();
  });
  await expect.poll(() => updatePayloads.length).toBe(1);
  await expect(
    reopenedTaskDialog.getByText("Saving changes..."),
  ).not.toBeVisible();
  expect(updatePayloads[0]).toEqual({ title: "Build layout improved" });

  const statusField = reopenedTaskDialog.getByLabel("Status");
  await statusField.focus();
  await statusField.selectOption("DONE");
  await statusField.evaluate((element) => {
    if (element instanceof HTMLElement) element.blur();
  });
  await expect.poll(() => updatePayloads.length).toBe(2);
  await expect(
    reopenedTaskDialog.getByText("Saving changes..."),
  ).not.toBeVisible();
  expect(updatePayloads[1]).toEqual({ status: "DONE" });

  const priorityField = reopenedTaskDialog.getByLabel("Priority");
  await priorityField.focus();
  await priorityField.selectOption("URGENT");
  await priorityField.evaluate((element) => {
    if (element instanceof HTMLElement) element.blur();
  });
  await expect.poll(() => updatePayloads.length).toBe(3);
  await expect(
    reopenedTaskDialog.getByText("Saving changes..."),
  ).not.toBeVisible();
  expect(updatePayloads[2]).toEqual({ priority: "URGENT" });

  const dueDateField = reopenedTaskDialog.getByLabel("Due date");
  await dueDateField.fill("2026-11-20");
  await dueDateField.evaluate((element) => {
    if (element instanceof HTMLElement) element.blur();
  });
  await expect.poll(() => updatePayloads.length).toBe(4);
  await expect(
    reopenedTaskDialog.getByText("Saving changes..."),
  ).not.toBeVisible();
  expect(updatePayloads[3]).toEqual({ dueDate: "2026-11-20" });

  const assigneeField = reopenedTaskDialog.getByLabel("Assignee");
  await assigneeField.focus();
  await assigneeField.selectOption("user-1");
  await assigneeField.evaluate((element) => {
    if (element instanceof HTMLElement) element.blur();
  });
  await expect.poll(() => updatePayloads.length).toBe(5);
  await expect(
    reopenedTaskDialog.getByText("Saving changes..."),
  ).not.toBeVisible();
  expect(updatePayloads[4]).toEqual({ assigneeId: "user-1" });

  await reopenedTaskDialog
    .getByRole("textbox", { name: "Description" })
    .fill("Revised responsive layout details.");
  await expect(reopenedTaskDialog.getByText("Unsaved changes")).toBeVisible();
  await reopenedTaskDialog
    .getByRole("button", { name: "Save description" })
    .click();
  await expect.poll(() => updatePayloads.length).toBe(6);
  expect(updatePayloads[5]).toEqual({
    description: "Revised responsive layout details.",
  });
  await expect(
    reopenedTaskDialog.getByText("Unsaved changes"),
  ).not.toBeVisible();
  await expect(
    reopenedTaskDialog.getByRole("heading", {
      name: "Build layout improved",
    }),
  ).toBeVisible();

  await reopenedTaskDialog.getByRole("button", { name: "Delete task" }).click();
  await reopenedTaskDialog
    .getByRole("button", { name: "Confirm delete" })
    .click();
  await expect(reopenedTaskDialog).not.toBeVisible();

  await page.getByRole("button", { name: "Create task" }).click();
  const createDialog = page.getByRole("dialog", { name: "Create task" });
  await expect(createDialog).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(createDialog).not.toBeVisible();

  await page.getByRole("button", { name: "Collapse header" }).click();
  await expect(page.getByRole("button", { name: "Show header" })).toBeVisible();
  await expect(
    page.locator("header").getByRole("button", { name: "Create task" }),
  ).toBeVisible();
  await expect(
    page.locator("main > section").getByRole("button", { name: "Create task" }),
  ).toHaveCount(0);
  await page
    .locator("header")
    .getByRole("button", { name: "Create task" })
    .click();
  await expect(page.getByRole("dialog", { name: "Create task" })).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(
    page.getByRole("dialog", { name: "Create task" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Show header" }).click();
  await expect(
    page.locator("main > section").getByRole("button", { name: "Create task" }),
  ).toBeVisible();
  await expect(
    page.locator("header").getByRole("button", { name: "Create task" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Collapse header" }),
  ).toBeVisible();
});

test("moves an overflowing workspace title into the compact top bar", async ({
  page,
}) => {
  await page.goto("/?story=workspace/adaptive-list");
  await page.setViewportSize({ width: 1280, height: 300 });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));

  const topBar = page.locator("header");
  await expect(topBar.getByText("All workspaces")).toBeVisible();
  await expect(topBar.getByText("Design")).toBeVisible();
});
