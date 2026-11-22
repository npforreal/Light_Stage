import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";
import { t } from "./i18n";

describe("App Dual View Integration", () => {
  it("renders Light Stage header, dual view and toolbar", () => {
    render(<App />);
    expect(screen.getByText("Light Stage")).toBeInTheDocument();
    expect(screen.getByText("Giờ chương trình")).toBeInTheDocument();
    expect(screen.getByText("Thời gian cue còn lại")).toBeInTheDocument();

    // Mode buttons
    expect(screen.getByTitle(t("header.tabRundownTitle"))).toBeInTheDocument();
    expect(screen.getByTitle(t("header.tabSplitTitle"))).toBeInTheDocument();
    expect(screen.getByTitle(t("header.tabTimelineTitle"))).toBeInTheDocument();
    expect(screen.getByTitle(t("header.tabStage3dTitle"))).toBeInTheDocument();
  });

  it("switches view modes on button click", async () => {
    render(<App />);

    const rundownBtn = screen.getByTitle(t("header.tabRundownTitle"));
    fireEvent.click(rundownBtn);

    // Rundown-only view unmounts the split view's Các làn thời gian pane
    expect(screen.queryByText("Các làn thời gian")).not.toBeInTheDocument();

    const timelineBtn = screen.getByTitle(t("header.tabTimelineTitle"));
    fireEvent.click(timelineBtn);

    expect(screen.getByText("Các làn thời gian")).toBeInTheDocument();

    const stageBtn = screen.getByTitle(t("header.tabStage3dTitle"));
    fireEvent.click(stageBtn);

    // Stage 3D is lazy-loaded; wait for the chunk before asserting.
    expect(await screen.findByTestId("stage-3d-view")).toBeInTheDocument();
  });

  it("toggles Operator Lock mode", () => {
    render(<App />);

    const lockBtn = screen.getByTitle(t("header.operatorLockInactiveTitle"));
    expect(lockBtn).toBeInTheDocument();
    fireEvent.click(lockBtn);

    expect(screen.getByText(t("header.operatorLocked"))).toBeInTheDocument();
    expect(screen.getByTitle(t("header.operatorLockActiveTitle"))).toBeInTheDocument();

    fireEvent.click(screen.getByTitle(t("header.operatorLockActiveTitle")));
    expect(screen.getByText(t("header.operatorLock"))).toBeInTheDocument();
  });

  it("opens Export Modal on Export button click", () => {
    render(<App />);

    const exportBtn = screen.getByTitle(t("header.exportReportTitle"));
    fireEvent.click(exportBtn);

    expect(screen.getByText(t("exportModal.title"))).toBeInTheDocument();
  });
});
