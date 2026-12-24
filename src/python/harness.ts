/**
 * Python code that runs the learner's code. The app's worker and the automated tests both use this,
 * so a tested example behaves the same way on the phone.
 */
export const MAX_OUTPUT_CHARS = 8000

export const HARNESS = `
import builtins, io, json, sys

class _Out(io.TextIOBase):
    """Sends printed text to the app, line by line, up to a limit."""
    def __init__(self, emit, limit):
        self.emit, self.limit = emit, limit
        self.sent, self.buffer, self.truncated = 0, "", False

    def writable(self):
        return True

    def write(self, text):
        if not isinstance(text, str):
            raise TypeError("write() argument must be str, not " + type(text).__name__)
        room = self.limit - self.sent - len(self.buffer)
        if len(text) > room:
            self.truncated = True
        self.buffer += text[:max(room, 0)]
        if "\\n" in text or len(self.buffer) > 200:
            self.flush()
        return len(text)

    def flush(self):
        if self.buffer:
            self.emit(self.buffer)
            self.sent += len(self.buffer)
            self.buffer = ""

def _no_input(prompt=""):
    raise RuntimeError("input() does not work inside PyPath. Put the value in the code instead.")

def _pypath_run(source, emit, limit):
    out = _Out(emit, limit)
    old = sys.stdout, sys.stderr, builtins.input
    sys.stdout = sys.stderr = out
    builtins.input = _no_input
    error = None
    try:
        exec(compile(source, "main.py", "exec"), {"__name__": "__main__"})
    except SystemExit:
        pass
    except SyntaxError as e:
        error = {"type": type(e).__name__, "message": e.msg, "line": e.lineno}
    except BaseException as e:
        line, tb = None, e.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == "main.py":
                line = tb.tb_lineno
            tb = tb.tb_next
        error = {"type": type(e).__name__, "message": str(e), "line": line}
    finally:
        out.flush()
        sys.stdout, sys.stderr, builtins.input = old
    return json.dumps({"error": error, "truncated": out.truncated})
`

export type PythonError = { type: string; message: string; line: number | null }
export type HarnessResult = { error: PythonError | null; truncated: boolean }
