// Real browser-side Python 3 runtime powered by Pyodide (CPython WebAssembly)
// Includes Python AST transformation so input() works interactively in the IDLE Shell without window.prompt().

export interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  runPython: (code: string) => unknown;
  globals: {
    set: (name: string, value: unknown) => void;
    get: (name: string) => unknown;
  };
  setStdout: (opts: { batched?: (text: string) => void; write?: (buffer: Uint8Array) => number }) => void;
  setStderr: (opts: { batched?: (text: string) => void; write?: (buffer: Uint8Array) => number }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

export type OutputHandler = {
  onStdout: (text: string) => void;
  onStderr: (text: string) => void;
  onRequestInput: (prompt: string) => Promise<string>;
};

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const PYTHON_RUNTIME_BOOTSTRAP = `
import ast
import codeop
import builtins
import sys
import traceback

__user_ns__ = {"__name__": "__main__", "__builtins__": builtins}

async def __web_input__(prompt=""):
    try:
        sys.stdout.flush()
        return await __js_input__(str(prompt) if prompt is not None else "")
    except Exception as exc:
        if "KeyboardInterrupt" in str(exc):
            raise KeyboardInterrupt()
        raise

class _AsyncInputTransformer(ast.NodeTransformer):
    def __init__(self, async_funcs):
        self.async_funcs = async_funcs

    def visit_FunctionDef(self, node):
        self.generic_visit(node)
        if node.name in self.async_funcs:
            return ast.AsyncFunctionDef(
                name=node.name,
                args=node.args,
                body=node.body,
                decorator_list=node.decorator_list,
                returns=node.returns,
                type_comment=node.type_comment,
                lineno=node.lineno,
                col_offset=node.col_offset,
            )
        return node

    def visit_Call(self, node):
        self.generic_visit(node)
        if isinstance(node.func, ast.Name):
            if node.func.id == "input":
                new_call = ast.Call(
                    func=ast.Name(id="__web_input__", ctx=ast.Load()),
                    args=node.args,
                    keywords=node.keywords,
                )
                return ast.Await(value=new_call)
            elif node.func.id in self.async_funcs:
                return ast.Await(value=node)
        return node

def _find_async_funcs(tree):
    calls_by_func = {}
    direct_async = set()

    class _Collector(ast.NodeVisitor):
        def __init__(self):
            self.current = None
        def visit_FunctionDef(self, node):
            prev = self.current
            self.current = node.name
            calls_by_func.setdefault(node.name, set())
            self.generic_visit(node)
            self.current = prev
        def visit_AsyncFunctionDef(self, node):
            prev = self.current
            self.current = node.name
            calls_by_func.setdefault(node.name, set())
            self.generic_visit(node)
            self.current = prev
        def visit_Call(self, node):
            if self.current and isinstance(node.func, ast.Name):
                if node.func.id == "input":
                    direct_async.add(self.current)
                else:
                    calls_by_func[self.current].add(node.func.id)
            self.generic_visit(node)

    _Collector().visit(tree)
    async_funcs = set(direct_async)
    changed = True
    while changed:
        changed = False
        for fname, callees in calls_by_func.items():
            if fname not in async_funcs and any(c in async_funcs for c in callees):
                async_funcs.add(fname)
                changed = True
    return async_funcs

def _transform_async_input(source):
    tree = ast.parse(source, mode="exec")
    async_funcs = _find_async_funcs(tree)
    transformer = _AsyncInputTransformer(async_funcs)
    new_tree = transformer.visit(tree)
    ast.fix_missing_locations(new_tree)
    return new_tree

def __check_shell_command__(source):
    try:
        code = codeop.compile_command(source, "<pyshell>", "single")
        if code is None:
            return "incomplete"
        return "complete"
    except SyntaxError:
        return "error"

async def __run_shell_command__(source):
    stripped = source.strip()
    if stripped in ("copyright", "copyright()", "credits", "credits()", "license", "license()"):
        if stripped.startswith("copyright"):
            print("Copyright (c) 2001-2020 Python Software Foundation.\\nAll Rights Reserved.")
        elif stripped.startswith("credits"):
            print("Thanks to CWI, CNRI, BeOpen.com, Zope Corporation and a cast of thousands\\nfor supporting Python development. See www.python.org for more information.")
        else:
            print("Type license() to see the full license text (PSF License Version 2).")
        return

    try:
        raw_tree = ast.parse(source, mode="exec")
    except SyntaxError:
        traceback.print_exc(limit=0)
        return

    __user_ns__["__web_input__"] = __web_input__
    is_single_expr = len(raw_tree.body) == 1 and isinstance(raw_tree.body[0], ast.Expr)
    tree = _transform_async_input(source)

    if is_single_expr:
        expr_val = tree.body[0].value
        tree.body[0] = ast.Assign(
            targets=[ast.Name(id="_", ctx=ast.Store())],
            value=expr_val
        )
        ast.fix_missing_locations(tree)

    flags = ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
    code_obj = compile(tree, "<pyshell>", "exec", flags=flags)
    try:
        res = eval(code_obj, __user_ns__)
        if hasattr(res, "__await__"):
            await res
        if is_single_expr and __user_ns__.get("_") is not None:
            print(repr(__user_ns__["_"]))
    except KeyboardInterrupt:
        print("KeyboardInterrupt", file=sys.stderr)
    except Exception:
        traceback.print_exc()

async def __run_module_code__(source, filename="<module>"):
    __user_ns__.clear()
    __user_ns__.update({
        "__name__": "__main__",
        "__builtins__": builtins,
        "__web_input__": __web_input__,
    })
    try:
        tree = _transform_async_input(source)
    except SyntaxError:
        traceback.print_exc(limit=0)
        return
    flags = ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
    code_obj = compile(tree, filename, "exec", flags=flags)
    try:
        res = eval(code_obj, __user_ns__)
        if hasattr(res, "__await__"):
            await res
    except KeyboardInterrupt:
        print("KeyboardInterrupt", file=sys.stderr)
    except Exception:
        traceback.print_exc()

def __reset_shell_namespace__():
    __user_ns__.clear()
    __user_ns__.update({
        "__name__": "__main__",
        "__builtins__": builtins,
        "__web_input__": __web_input__,
    })
`;

class PythonRuntimeService {
  private pyodide: PyodideInstance | null = null;
  private loadingPromise: Promise<PyodideInstance> | null = null;
  private activeHandler: OutputHandler | null = null;
  private pendingInputReject: ((err: Error) => void) | null = null;

  public setOutputHandler(handler: OutputHandler) {
    this.activeHandler = handler;
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Không thể tải Pyodide CDN. Vui lòng kiểm tra kết nối mạng.'));
      document.head.appendChild(script);
    });
  }

  public async ensureReady(): Promise<PyodideInstance> {
    if (this.pyodide) return this.pyodide;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      await this.loadScript(`${PYODIDE_BASE}pyodide.js`);
      if (!window.loadPyodide) {
        throw new Error('Không tìm thấy bộ khởi tạo Python (loadPyodide).');
      }
      const instance = await window.loadPyodide({ indexURL: PYODIDE_BASE });

      const stdoutDecoder = new TextDecoder();
      const stderrDecoder = new TextDecoder();

      instance.setStdout({
        write: (buffer: Uint8Array) => {
          const text = stdoutDecoder.decode(buffer, { stream: true });
          if (text) this.activeHandler?.onStdout(text);
          return buffer.length;
        },
      });
      instance.setStderr({
        write: (buffer: Uint8Array) => {
          const text = stderrDecoder.decode(buffer, { stream: true });
          if (text) this.activeHandler?.onStderr(text);
          return buffer.length;
        },
      });

      // Expose interactive input bridge to Python
      instance.globals.set('__js_input__', async (promptText: unknown = '') => {
        const promptStr = promptText === undefined || promptText === null ? '' : String(promptText);
        if (!this.activeHandler) return '';
        return new Promise<string>((resolve, reject) => {
          this.pendingInputReject = reject;
          this.activeHandler!
            .onRequestInput(promptStr)
            .then((val) => {
              this.pendingInputReject = null;
              resolve(val);
            })
            .catch((err) => {
              this.pendingInputReject = null;
              reject(err);
            });
        });
      });

      await instance.runPythonAsync(PYTHON_RUNTIME_BOOTSTRAP);
      this.pyodide = instance;
      return instance;
    })();

    try {
      return await this.loadingPromise;
    } catch (err) {
      this.loadingPromise = null;
      throw err;
    }
  }

  public isLoaded(): boolean {
    return this.pyodide !== null;
  }

  public async checkShellCompleteness(source: string): Promise<'incomplete' | 'complete' | 'error'> {
    const py = await this.ensureReady();
    py.globals.set('__tmp_src__', source);
    const res = py.runPython('__check_shell_command__(__tmp_src__)');
    return String(res) as 'incomplete' | 'complete' | 'error';
  }

  public async runShellCommand(source: string): Promise<void> {
    const py = await this.ensureReady();
    py.globals.set('__tmp_src__', source);
    await py.runPythonAsync('await __run_shell_command__(__tmp_src__)');
  }

  public async runModule(source: string, filename: string): Promise<void> {
    const py = await this.ensureReady();
    py.globals.set('__tmp_src__', source);
    py.globals.set('__tmp_file__', filename);
    await py.runPythonAsync('await __run_module_code__(__tmp_src__, __tmp_file__)');
  }

  public async resetNamespace(): Promise<void> {
    if (this.pendingInputReject) {
      this.pendingInputReject(new Error('KeyboardInterrupt'));
      this.pendingInputReject = null;
    }
    if (this.pyodide) {
      this.pyodide.runPython('__reset_shell_namespace__()');
    }
  }

  public interrupt(): void {
    if (this.pendingInputReject) {
      this.pendingInputReject(new Error('KeyboardInterrupt'));
      this.pendingInputReject = null;
    }
  }
}

export const pythonRuntime = new PythonRuntimeService();
