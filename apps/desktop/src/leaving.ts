// What the desktop app asks when its page holds back from being left (docs/desktop.md, "Closing during a run"): the
// page asks before it is unloaded while a stage runs, an import goes on, or an edit isn't saved (`beforeunload`,
// apps/web/src/leaveWarning.ts, saving.ts), and Electron, unlike a browser, shows no question then: it keeps the
// window open without a word. The main process asks instead, with these words, generic since it can't tell which of
// them it is: whether the window is closing ("Close": on macOS the app may stay in the dock, elsewhere it quits) or the
// page is being reloaded.

export type LeaveQuestion = { message: string; detail: string; buttons: [string, string] };

export function leaveQuestion(closing: boolean): LeaveQuestion {
  return {
    message: "Are you sure?",
    detail: `${closing ? "Closing" : "Reloading"} will interrupt any running processes (e.g. a pipeline stage or a project import) and lose any information that hasn't been saved.`,
    buttons: [closing ? "Close" : "Reload", "Cancel"],
  };
}
