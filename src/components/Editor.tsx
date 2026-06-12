import CodeMirror from '@uiw/react-codemirror'
import { EditorView } from '@codemirror/view'

interface EditorProps {
  value: string
  onChange: (value: string) => void
}

const theme = EditorView.theme({
  '&': { fontSize: '13px', height: '100%' },
  '.cm-scroller': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    lineHeight: '1.6',
  },
  '&.cm-focused': { outline: 'none' },
})

export default function Editor({ value, onChange }: EditorProps) {
  return (
    <div className="editor">
      <CodeMirror
        value={value}
        height="100%"
        theme="dark"
        extensions={[theme, EditorView.lineWrapping]}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLine: true,
          foldGutter: false,
          autocompletion: false,
        }}
        onChange={onChange}
      />
    </div>
  )
}
