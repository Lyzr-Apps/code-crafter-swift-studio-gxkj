'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import { FiBook, FiCode, FiMail, FiCheck, FiChevronRight, FiChevronDown, FiCopy, FiSend, FiX, FiMenu, FiAward, FiClock, FiTrendingUp, FiTarget, FiMessageSquare, FiArrowLeft, FiArrowRight, FiEye, FiEyeOff, FiBookOpen, FiLayout, FiLayers, FiPenTool, FiPackage, FiPlay, FiLoader } from 'react-icons/fi'
import { HiOutlineAcademicCap, HiOutlineSparkles, HiOutlineLightBulb } from 'react-icons/hi'
import { VscCode, VscTerminal } from 'react-icons/vsc'

// ─── Constants ───────────────────────────────────────────────────────────────

const TUTOR_AGENT_ID = '699e7b1aa3d2e42e6173b25b'
const EMAIL_AGENT_ID = '699e7b2cb314849254ccc1a1'

const LEARNING_PATH = [
  {
    id: 'html-css',
    title: 'HTML/CSS Foundations',
    icon: 'layout' as const,
    description: 'Build the structure and style of web pages, drawing parallels from Python templating.',
    lessons: [
      { id: 'html-basics', title: 'HTML Document Structure' },
      { id: 'css-selectors', title: 'CSS Selectors & Box Model' },
      { id: 'flexbox', title: 'Flexbox Layout System' },
      { id: 'css-grid', title: 'CSS Grid for Complex Layouts' },
      { id: 'responsive', title: 'Responsive Design & Media Queries' },
    ]
  },
  {
    id: 'javascript',
    title: 'JavaScript Essentials',
    icon: 'code' as const,
    description: 'Master JavaScript fundamentals with comparisons to Python syntax and patterns.',
    lessons: [
      { id: 'js-variables', title: 'Variables, Types & Functions' },
      { id: 'js-dom', title: 'DOM Manipulation & Events' },
      { id: 'js-async', title: 'Async/Await & Promises' },
      { id: 'js-modules', title: 'ES Modules & Bundling' },
    ]
  },
  {
    id: 'frameworks',
    title: 'React & Vue Frameworks',
    icon: 'layers' as const,
    description: 'Build component-based UIs with modern JavaScript frameworks.',
    lessons: [
      { id: 'react-components', title: 'React Components & JSX' },
      { id: 'react-state', title: 'State Management & Hooks' },
      { id: 'react-routing', title: 'Routing & Navigation' },
      { id: 'vue-intro', title: 'Vue.js Fundamentals' },
    ]
  },
  {
    id: 'design',
    title: 'Design Principles',
    icon: 'pen' as const,
    description: 'Learn visual hierarchy, color theory, typography, and UX fundamentals.',
    lessons: [
      { id: 'visual-hierarchy', title: 'Visual Hierarchy & Layout' },
      { id: 'color-typography', title: 'Color Theory & Typography' },
      { id: 'ux-patterns', title: 'UX Patterns & Accessibility' },
    ]
  },
  {
    id: 'capstone',
    title: 'Full-Stack Capstone',
    icon: 'package' as const,
    description: 'Combine everything to build a complete web application from scratch.',
    lessons: [
      { id: 'project-planning', title: 'Project Planning & Architecture' },
      { id: 'frontend-build', title: 'Frontend Implementation' },
      { id: 'api-integration', title: 'API Integration & Deployment' },
    ]
  },
]

const ALL_LESSONS = LEARNING_PATH.flatMap(m => m.lessons.map(l => ({ ...l, moduleId: m.id, moduleTitle: m.title })))
const TOTAL_LESSONS = ALL_LESSONS.length

// ─── Types ───────────────────────────────────────────────────────────────────

interface CodeExample {
  language: string
  title: string
  code: string
  explanation: string
}

interface PythonComparison {
  python_code: string
  frontend_code: string
  explanation: string
}

interface LessonSection {
  section_number: number
  title: string
  explanation: string
  code_examples: CodeExample[]
  python_comparison: PythonComparison
  key_takeaways: string[]
}

interface Exercise {
  prompt: string
  hints: string[]
  solution: string
}

interface LessonData {
  lesson_title: string
  module_name: string
  overview: string
  objectives: string[]
  sections: LessonSection[]
  exercises: Exercise[]
  tips: string[]
  common_mistakes: string[]
  next_steps: string
  estimated_minutes: number
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ActivityItem {
  lessonTitle: string
  moduleName: string
  completedAt: string
}

interface EmailResult {
  email_sent: boolean
  recipient: string
  subject: string
  body_preview: string
  status_message: string
}

type ViewType = 'dashboard' | 'lesson' | 'progress'

// ─── Safe JSON parser ────────────────────────────────────────────────────────

function safeParseResult(result: AIAgentResponse): any {
  if (!result.success) return null
  const r = result.response?.result
  if (!r) return null
  if (typeof r === 'string') {
    try { return JSON.parse(r) } catch { return null }
  }
  if (typeof r.result === 'string') {
    try { return JSON.parse(r.result) } catch { return r }
  }
  if (r.result && typeof r.result === 'object') {
    return r.result
  }
  return r
}

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) {
    const codeParts = text.split(/`([^`]+)`/g)
    if (codeParts.length === 1) return text
    return codeParts.map((part, i) =>
      i % 2 === 1 ? (
        <code key={i} className="px-1 py-0.5 bg-secondary text-accent font-mono text-xs">{part}</code>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    )
  }
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">{part}</strong>
    ) : (
      <React.Fragment key={i}>{typeof part === 'string' ? formatInline(part) : part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-primary">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-primary">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-primary">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm text-muted-foreground">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm text-muted-foreground">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm text-muted-foreground">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── Sample Data ─────────────────────────────────────────────────────────────

const SAMPLE_LESSON: LessonData = {
  lesson_title: 'HTML Document Structure',
  module_name: 'HTML/CSS Foundations',
  overview: 'Learn the fundamental building blocks of every web page. We will explore the HTML document structure, semantic elements, and draw comparisons to Python templating systems like Jinja2.',
  objectives: [
    'Understand the HTML document skeleton (DOCTYPE, html, head, body)',
    'Use semantic HTML5 elements effectively',
    'Compare HTML templating to Python string formatting and Jinja2',
    'Build a well-structured web page from scratch'
  ],
  sections: [
    {
      section_number: 1,
      title: 'The HTML Document Skeleton',
      explanation: 'Every HTML page starts with a standard structure. Think of it like the `if __name__ == "__main__"` block in Python -- it is the entry point that the browser reads first. The DOCTYPE declaration tells the browser which version of HTML to use, while the `<html>` tag wraps everything.',
      code_examples: [
        {
          language: 'html',
          title: 'Basic HTML5 Document',
          code: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>My First Page</title>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n  <p>Welcome to web development.</p>\n</body>\n</html>',
          explanation: 'The DOCTYPE declaration is not an HTML tag -- it tells the browser to render in standards mode. The head contains metadata, while the body holds visible content.'
        }
      ],
      python_comparison: {
        python_code: 'from flask import render_template\n\n@app.route("/")\ndef home():\n    return render_template(\n        "index.html",\n        title="My First Page",\n        greeting="Hello, World!"\n    )',
        frontend_code: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <title>{{ title }}</title>\n</head>\n<body>\n  <h1>{{ greeting }}</h1>\n</body>\n</html>',
        explanation: 'In Python/Flask, you use render_template() to inject data into HTML. The HTML structure is the template that receives Python variables. As a Python developer, you already understand the concept of separating logic from presentation.'
      },
      key_takeaways: [
        'Every HTML page needs DOCTYPE, html, head, and body tags',
        'The head section holds metadata (title, charset, viewport)',
        'The body section contains all visible page content'
      ]
    },
    {
      section_number: 2,
      title: 'Semantic HTML5 Elements',
      explanation: 'Semantic elements describe their meaning to both the browser and the developer. Instead of using generic `<div>` tags everywhere, semantic elements like `<header>`, `<nav>`, `<main>`, `<article>`, and `<footer>` make your code self-documenting -- similar to how Python encourages readable, descriptive function names.',
      code_examples: [
        {
          language: 'html',
          title: 'Semantic Page Layout',
          code: '<header>\n  <nav>\n    <a href="/">Home</a>\n    <a href="/about">About</a>\n  </nav>\n</header>\n<main>\n  <article>\n    <h2>Blog Post Title</h2>\n    <p>Article content here...</p>\n  </article>\n  <aside>\n    <h3>Related Links</h3>\n  </aside>\n</main>\n<footer>\n  <p>Copyright 2024</p>\n</footer>',
          explanation: 'Each semantic tag communicates purpose. Screen readers and search engines understand your page structure better with semantic HTML.'
        }
      ],
      python_comparison: {
        python_code: '# Python: descriptive class names\nclass BlogPost:\n    def __init__(self):\n        self.header = Header()\n        self.content = Content()\n        self.sidebar = Sidebar()\n        self.footer = Footer()',
        frontend_code: '<!-- HTML: semantic elements -->\n<header>...</header>\n<main>\n  <article>...</article>\n  <aside>...</aside>\n</main>\n<footer>...</footer>',
        explanation: 'Just like Python classes have descriptive names that communicate purpose, semantic HTML elements describe what content they contain rather than how it should look.'
      },
      key_takeaways: [
        'Use <header>, <nav>, <main>, <footer> for page structure',
        'Use <article>, <section>, <aside> for content grouping',
        'Semantic HTML improves accessibility and SEO'
      ]
    }
  ],
  exercises: [
    {
      prompt: 'Create a complete HTML5 page for a personal portfolio. It should include a header with navigation, a main section with an "About Me" article, a skills aside, and a footer with contact info.',
      hints: [
        'Start with the DOCTYPE and basic structure',
        'Use <nav> inside <header> for navigation links',
        'Wrap your main content in <main> and use <article> for the About section'
      ],
      solution: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>My Portfolio</title>\n</head>\n<body>\n  <header>\n    <nav>\n      <a href="#about">About</a>\n      <a href="#skills">Skills</a>\n      <a href="#contact">Contact</a>\n    </nav>\n  </header>\n  <main>\n    <article id="about">\n      <h1>About Me</h1>\n      <p>I am a Python developer learning frontend.</p>\n    </article>\n    <aside id="skills">\n      <h2>Skills</h2>\n      <ul>\n        <li>Python</li>\n        <li>HTML/CSS</li>\n      </ul>\n    </aside>\n  </main>\n  <footer id="contact">\n    <p>Email: dev@example.com</p>\n  </footer>\n</body>\n</html>'
    }
  ],
  tips: [
    'Always validate your HTML using the W3C Markup Validation Service',
    'Use the browser DevTools (F12) to inspect element structure',
    'Install an HTML linter in your code editor for real-time feedback'
  ],
  common_mistakes: [
    'Forgetting the DOCTYPE declaration (causes quirks mode rendering)',
    'Nesting block elements inside inline elements incorrectly',
    'Using <div> for everything instead of semantic elements',
    'Missing closing tags which can break layout unexpectedly'
  ],
  next_steps: 'Now that you understand HTML structure, the next lesson covers CSS Selectors & Box Model -- where you will learn to style and position these elements on the page.',
  estimated_minutes: 25
}

const SAMPLE_ACTIVITY: ActivityItem[] = [
  { lessonTitle: 'HTML Document Structure', moduleName: 'HTML/CSS Foundations', completedAt: '2024-01-15T10:30:00Z' },
  { lessonTitle: 'CSS Selectors & Box Model', moduleName: 'HTML/CSS Foundations', completedAt: '2024-01-14T15:45:00Z' },
  { lessonTitle: 'Flexbox Layout System', moduleName: 'HTML/CSS Foundations', completedAt: '2024-01-13T09:20:00Z' },
]

const SAMPLE_COMPLETED = ['html-basics', 'css-selectors', 'flexbox']

// ─── Module Icon Helper ─────────────────────────────────────────────────────

function ModuleIcon({ type, className }: { type: string; className?: string }) {
  const cn = className || 'w-5 h-5'
  switch (type) {
    case 'layout': return <FiLayout className={cn} />
    case 'code': return <FiCode className={cn} />
    case 'layers': return <FiLayers className={cn} />
    case 'pen': return <FiPenTool className={cn} />
    case 'package': return <FiPackage className={cn} />
    default: return <FiBook className={cn} />
  }
}

// ─── Code Block Component ───────────────────────────────────────────────────

function CodeBlock({ code, language, title }: { code: string; language: string; title?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
    }
  }, [code])

  return (
    <div className="border border-border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-secondary border-b border-border">
        <div className="flex items-center gap-2">
          <VscCode className="w-3.5 h-3.5 text-accent" />
          <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">{language}</span>
          {title && <span className="text-xs text-muted-foreground ml-2">// {title}</span>}
        </div>
        <button onClick={handleCopy} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-0.5">
          {copied ? <><FiCheck className="w-3 h-3 text-accent" /> copied</> : <><FiCopy className="w-3 h-3" /> copy</>}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto bg-[hsl(70,10%,10%)]">
        <code className="font-mono text-sm text-foreground whitespace-pre-wrap leading-relaxed">{code}</code>
      </pre>
    </div>
  )
}

// ─── Python Comparison Component ────────────────────────────────────────────

function PythonComparisonBlock({ comparison }: { comparison: PythonComparison }) {
  if (!comparison?.python_code && !comparison?.frontend_code) return null
  return (
    <div className="border border-border my-4">
      <div className="px-3 py-2 bg-secondary border-b border-border flex items-center gap-2">
        <HiOutlineSparkles className="w-4 h-4 text-primary" />
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">Python vs Frontend Comparison</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2">
        <div className="border-b md:border-b-0 md:border-r border-border">
          <div className="px-3 py-1.5 bg-[hsl(261,100%,75%,0.08)] border-b border-border">
            <span className="text-xs font-mono text-[hsl(261,100%,75%)] uppercase tracking-wider">Python</span>
          </div>
          <pre className="p-3 overflow-x-auto bg-[hsl(70,10%,10%)]">
            <code className="font-mono text-xs text-foreground whitespace-pre-wrap">{comparison.python_code ?? ''}</code>
          </pre>
        </div>
        <div>
          <div className="px-3 py-1.5 bg-[hsl(80,80%,50%,0.08)] border-b border-border">
            <span className="text-xs font-mono text-accent uppercase tracking-wider">Frontend</span>
          </div>
          <pre className="p-3 overflow-x-auto bg-[hsl(70,10%,10%)]">
            <code className="font-mono text-xs text-foreground whitespace-pre-wrap">{comparison.frontend_code ?? ''}</code>
          </pre>
        </div>
      </div>
      {comparison.explanation && (
        <div className="px-4 py-3 bg-secondary border-t border-border">
          <p className="text-xs text-muted-foreground leading-relaxed">{formatInline(comparison.explanation)}</p>
        </div>
      )}
    </div>
  )
}

// ─── Exercise Component ─────────────────────────────────────────────────────

function ExerciseCard({ exercise, index }: { exercise: Exercise; index: number }) {
  const [showHints, setShowHints] = useState(false)
  const [showSolution, setShowSolution] = useState(false)

  return (
    <div className="border border-border">
      <div className="px-4 py-3 bg-secondary flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FiTarget className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold">Exercise {index + 1}</span>
        </div>
      </div>
      <div className="p-4 space-y-3">
        <p className="text-sm text-foreground leading-relaxed">{formatInline(exercise.prompt ?? '')}</p>
        <div className="flex gap-2">
          <button onClick={() => setShowHints(!showHints)} className="flex items-center gap-1 text-xs px-2 py-1 border border-border bg-secondary hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <HiOutlineLightBulb className="w-3.5 h-3.5" />
            {showHints ? 'Hide Hints' : 'Show Hints'}
          </button>
          <button onClick={() => setShowSolution(!showSolution)} className="flex items-center gap-1 text-xs px-2 py-1 border border-border bg-secondary hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            {showSolution ? <FiEyeOff className="w-3.5 h-3.5" /> : <FiEye className="w-3.5 h-3.5" />}
            {showSolution ? 'Hide Solution' : 'Show Solution'}
          </button>
        </div>
        {showHints && Array.isArray(exercise.hints) && (
          <div className="border-l-2 border-primary pl-3 space-y-1">
            {exercise.hints.map((hint, hi) => (
              <p key={hi} className="text-xs text-muted-foreground flex items-start gap-1"><HiOutlineLightBulb className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" />{hint}</p>
            ))}
          </div>
        )}
        {showSolution && exercise.solution && (
          <CodeBlock code={exercise.solution} language="html" title="Solution" />
        )}
      </div>
    </div>
  )
}

// ─── ErrorBoundary ──────────────────────────────────────────────────────────

class InlineErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Main Page Component ────────────────────────────────────────────────────

export default function Page() {
  // ── View state ──
  const [view, setView] = useState<ViewType>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  // ── Progress state ──
  const [completedLessons, setCompletedLessons] = useState<string[]>([])
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([])
  const [streak, setStreak] = useState(0)
  const [expandedModules, setExpandedModules] = useState<string[]>([LEARNING_PATH[0].id])

  // ── Lesson state ──
  const [currentLessonId, setCurrentLessonId] = useState<string | null>(null)
  const [lessonData, setLessonData] = useState<LessonData | null>(null)
  const [lessonLoading, setLessonLoading] = useState(false)
  const [lessonError, setLessonError] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)

  // ── Chat state ──
  const [chatOpen, setChatOpen] = useState(true)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  // ── Email modal state ──
  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [emailForm, setEmailForm] = useState({ recipient: '', subject: 'Frontend Development Progress Update', body: '' })
  const [emailSending, setEmailSending] = useState(false)
  const [emailResult, setEmailResult] = useState<EmailResult | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)

  // ── Active agent tracking ──
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // ── Hydration safe ──
  const [mounted, setMounted] = useState(false)

  // ── Load from localStorage ──
  useEffect(() => {
    setMounted(true)
    try {
      const saved = localStorage.getItem('tutor_completedLessons')
      if (saved) setCompletedLessons(JSON.parse(saved))
      const savedActivity = localStorage.getItem('tutor_recentActivity')
      if (savedActivity) setRecentActivity(JSON.parse(savedActivity))
      const savedStreak = localStorage.getItem('tutor_streak')
      if (savedStreak) setStreak(parseInt(savedStreak, 10) || 0)
    } catch {
      // ignore localStorage errors
    }
  }, [])

  // ── Save to localStorage ──
  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem('tutor_completedLessons', JSON.stringify(completedLessons))
      localStorage.setItem('tutor_recentActivity', JSON.stringify(recentActivity))
      localStorage.setItem('tutor_streak', String(streak))
    } catch {
      // ignore localStorage errors
    }
  }, [completedLessons, recentActivity, streak, mounted])

  // ── Chat auto-scroll ──
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  // ── Computed progress ──
  const effectiveCompleted = sampleMode ? SAMPLE_COMPLETED : completedLessons
  const effectiveActivity = sampleMode ? SAMPLE_ACTIVITY : recentActivity
  const effectiveStreak = sampleMode ? 7 : streak
  const overallProgress = Math.round((effectiveCompleted.length / TOTAL_LESSONS) * 100)

  const getModuleProgress = useCallback((moduleId: string) => {
    const mod = LEARNING_PATH.find(m => m.id === moduleId)
    if (!mod) return 0
    const done = mod.lessons.filter(l => effectiveCompleted.includes(l.id)).length
    return Math.round((done / mod.lessons.length) * 100)
  }, [effectiveCompleted])

  const getCurrentModuleTitle = useCallback(() => {
    for (const mod of LEARNING_PATH) {
      const hasIncomplete = mod.lessons.some(l => !effectiveCompleted.includes(l.id))
      if (hasIncomplete) return mod.title
    }
    return 'All Complete!'
  }, [effectiveCompleted])

  // ── Navigation helpers ──
  const currentLessonIndex = ALL_LESSONS.findIndex(l => l.id === currentLessonId)
  const prevLesson = currentLessonIndex > 0 ? ALL_LESSONS[currentLessonIndex - 1] : null
  const nextLesson = currentLessonIndex < ALL_LESSONS.length - 1 ? ALL_LESSONS[currentLessonIndex + 1] : null

  // ── Start a lesson ──
  const startLesson = useCallback(async (lessonId: string) => {
    const lesson = ALL_LESSONS.find(l => l.id === lessonId)
    if (!lesson) return

    setCurrentLessonId(lessonId)
    setView('lesson')
    setLessonData(null)
    setLessonError(null)
    setChatMessages([])
    setSessionId(null)
    setMobileSidebarOpen(false)

    if (sampleMode) {
      setLessonData(SAMPLE_LESSON)
      return
    }

    setLessonLoading(true)
    setActiveAgentId(TUTOR_AGENT_ID)
    try {
      const message = `Teach me the lesson "${lesson.title}" from the "${lesson.moduleTitle}" module. I am a Python developer learning frontend development. Please provide a comprehensive lesson with code examples, Python comparisons, exercises, tips, and common mistakes. Format the response as structured JSON with lesson_title, module_name, overview, objectives, sections (with code_examples and python_comparison), exercises, tips, common_mistakes, next_steps, and estimated_minutes.`
      const result = await callAIAgent(message, TUTOR_AGENT_ID)
      setSessionId(result.session_id ?? null)
      const parsed = safeParseResult(result)
      if (parsed) {
        setLessonData(parsed as LessonData)
      } else {
        setLessonError('Failed to parse lesson data. Please try again.')
      }
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Failed to load lesson')
    } finally {
      setLessonLoading(false)
      setActiveAgentId(null)
    }
  }, [sampleMode])

  // ── Mark lesson complete ──
  const markComplete = useCallback(() => {
    if (!currentLessonId) return
    const lesson = ALL_LESSONS.find(l => l.id === currentLessonId)
    if (!lesson) return

    if (!sampleMode && !completedLessons.includes(currentLessonId)) {
      setCompletedLessons(prev => [...prev, currentLessonId])
      setRecentActivity(prev => [{
        lessonTitle: lesson.title,
        moduleName: lesson.moduleTitle,
        completedAt: new Date().toISOString()
      }, ...prev].slice(0, 20))
      setStreak(prev => prev + 1)
    }

    if (nextLesson) {
      startLesson(nextLesson.id)
    } else {
      setView('dashboard')
    }
  }, [currentLessonId, completedLessons, nextLesson, sampleMode, startLesson])

  // ── Chat with tutor ──
  const sendChatMessage = useCallback(async () => {
    if (!chatInput.trim() || chatLoading) return
    const msg = chatInput.trim()
    setChatInput('')
    setChatMessages(prev => [...prev, { role: 'user', content: msg }])
    setChatLoading(true)
    setActiveAgentId(TUTOR_AGENT_ID)
    try {
      const context = lessonData?.lesson_title ? ` (Current lesson: ${lessonData.lesson_title})` : ''
      const result = await callAIAgent(
        msg + context,
        TUTOR_AGENT_ID,
        sessionId ? { session_id: sessionId } : undefined
      )
      if (!sessionId && result.session_id) {
        setSessionId(result.session_id)
      }
      const parsed = safeParseResult(result)
      let responseText = ''
      if (parsed) {
        if (typeof parsed === 'string') {
          responseText = parsed
        } else if (parsed.overview) {
          responseText = parsed.overview
        } else if (parsed.explanation) {
          responseText = parsed.explanation
        } else if (result.response?.message) {
          responseText = result.response.message
        } else {
          responseText = JSON.stringify(parsed, null, 2)
        }
      } else if (result.response?.message) {
        responseText = result.response.message
      } else {
        responseText = 'I received your question but could not format a response. Please try rephrasing.'
      }
      setChatMessages(prev => [...prev, { role: 'assistant', content: responseText }])
    } catch {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }, [chatInput, chatLoading, lessonData, sessionId])

  // ── Send progress email ──
  const sendProgressEmail = useCallback(async () => {
    if (!emailForm.recipient.trim()) return
    setEmailSending(true)
    setEmailError(null)
    setEmailResult(null)
    setActiveAgentId(EMAIL_AGENT_ID)

    const progressSummary = `Lessons completed: ${effectiveCompleted.length}/${TOTAL_LESSONS}. Current module: ${getCurrentModuleTitle()}. Learning streak: ${effectiveStreak} days. Completed lessons: ${effectiveCompleted.map(id => ALL_LESSONS.find(l => l.id === id)?.title ?? id).join(', ') || 'None yet'}.`

    try {
      const message = `Send a progress update email to ${emailForm.recipient} with subject "${emailForm.subject}". Here is the student's progress in the Frontend Development Tutor program: ${progressSummary}${emailForm.body ? ` Additional notes: ${emailForm.body}` : ''}`
      const result = await callAIAgent(message, EMAIL_AGENT_ID)
      const parsed = safeParseResult(result)
      if (parsed) {
        setEmailResult(parsed as EmailResult)
      } else {
        setEmailResult({
          email_sent: result.success,
          recipient: emailForm.recipient,
          subject: emailForm.subject,
          body_preview: progressSummary,
          status_message: result.success ? 'Email sent successfully' : (result.response?.message ?? 'Unknown status')
        })
      }
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setEmailSending(false)
      setActiveAgentId(null)
    }
  }, [emailForm, effectiveCompleted, effectiveStreak, getCurrentModuleTitle])

  // ── Format date ──
  const formatDate = (iso: string) => {
    if (!iso || !mounted) return '...'
    try {
      return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return iso
    }
  }

  // ── Toggle module expand ──
  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev =>
      prev.includes(moduleId) ? prev.filter(m => m !== moduleId) : [...prev, moduleId]
    )
  }

  // ── Sidebar ──
  function renderSidebar() {
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <VscTerminal className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold tracking-wider uppercase">Learning Path</span>
          </div>
          <button onClick={() => { setSidebarOpen(false); setMobileSidebarOpen(false) }} className="text-muted-foreground hover:text-foreground transition-colors">
            <FiX className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {LEARNING_PATH.map((mod, mi) => {
            const modProgress = getModuleProgress(mod.id)
            const isExpanded = expandedModules.includes(mod.id)
            return (
              <div key={mod.id}>
                <button onClick={() => toggleModule(mod.id)} className="w-full px-4 py-2.5 flex items-center gap-2 hover:bg-secondary transition-colors text-left">
                  {isExpanded ? <FiChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" /> : <FiChevronRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                  <ModuleIcon type={mod.icon} className="w-4 h-4 text-accent flex-shrink-0" />
                  <span className="text-xs font-semibold flex-1 truncate">{mod.title}</span>
                  {modProgress === 100 && <FiCheck className="w-3.5 h-3.5 text-accent flex-shrink-0" />}
                  {modProgress > 0 && modProgress < 100 && <span className="text-[10px] text-muted-foreground flex-shrink-0">{modProgress}%</span>}
                </button>
                {isExpanded && (
                  <div className="ml-4 border-l border-border">
                    {mod.lessons.map((lesson, li) => {
                      const isCompleted = effectiveCompleted.includes(lesson.id)
                      const isActive = currentLessonId === lesson.id && view === 'lesson'
                      return (
                        <button key={lesson.id} onClick={() => startLesson(lesson.id)} className={`w-full px-4 py-2 flex items-center gap-2 text-left text-xs transition-colors ${isActive ? 'bg-secondary text-primary border-l-2 border-primary -ml-px' : 'hover:bg-secondary text-muted-foreground hover:text-foreground'}`}>
                          {isCompleted ? <FiCheck className="w-3 h-3 text-accent flex-shrink-0" /> : <span className="w-3 h-3 border border-border flex-shrink-0 flex items-center justify-center text-[8px] text-muted-foreground">{mi + 1}.{li + 1}</span>}
                          <span className="truncate">{lesson.title}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="px-4 py-3 border-t border-border space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Agents</p>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 flex-shrink-0 ${activeAgentId === TUTOR_AGENT_ID ? 'bg-accent animate-pulse' : 'bg-muted-foreground'}`} />
              <span className="text-[10px] text-muted-foreground truncate">Tutor Coordinator</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 flex-shrink-0 ${activeAgentId === EMAIL_AGENT_ID ? 'bg-accent animate-pulse' : 'bg-muted-foreground'}`} />
              <span className="text-[10px] text-muted-foreground truncate">Progress Email Agent</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Dashboard View ──
  function renderDashboard() {
    const currentModule = getCurrentModuleTitle()
    return (
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        <div className="border border-border bg-card p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <HiOutlineAcademicCap className="w-5 h-5 text-primary" />
                <h1 className="text-xl font-bold tracking-tight">Frontend Development Tutor</h1>
              </div>
              <p className="text-sm text-muted-foreground">Python developer? Master frontend development with hands-on lessons and code comparisons.</p>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">{overallProgress}%</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Overall</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-accent">{effectiveStreak}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Streak</p>
              </div>
              <div className="text-center hidden sm:block">
                <p className="text-sm font-semibold truncate max-w-[120px]">{currentModule}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Current</p>
              </div>
            </div>
          </div>
          <div className="mt-4 h-1.5 bg-secondary w-full">
            <div className="h-full bg-primary transition-all duration-500" style={{ width: `${overallProgress}%` }} />
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Modules</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {LEARNING_PATH.map((mod) => {
              const progress = getModuleProgress(mod.id)
              const completedCount = mod.lessons.filter(l => effectiveCompleted.includes(l.id)).length
              const firstIncomplete = mod.lessons.find(l => !effectiveCompleted.includes(l.id))
              const isComplete = progress === 100
              return (
                <div key={mod.id} className="border border-border bg-card p-4 hover:border-muted transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-secondary flex items-center justify-center flex-shrink-0">
                        <ModuleIcon type={mod.icon} className="w-4 h-4 text-accent" />
                      </div>
                      <h3 className="text-sm font-semibold">{mod.title}</h3>
                    </div>
                    {isComplete && <FiAward className="w-4 h-4 text-primary flex-shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{mod.description}</p>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-2">
                    <span>{completedCount}/{mod.lessons.length} lessons</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-1 bg-secondary mb-3">
                    <div className="h-full bg-accent transition-all duration-500" style={{ width: `${progress}%` }} />
                  </div>
                  <button onClick={() => { if (firstIncomplete) startLesson(firstIncomplete.id); else if (mod.lessons[0]) startLesson(mod.lessons[0].id) }} className="w-full py-1.5 text-xs font-semibold border border-border bg-secondary hover:bg-muted text-foreground transition-colors flex items-center justify-center gap-1">
                    {isComplete ? <><FiBookOpen className="w-3 h-3" /> Review</> : completedCount > 0 ? <><FiPlay className="w-3 h-3" /> Continue</> : <><FiPlay className="w-3 h-3" /> Start</>}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Recent Activity</h2>
          {effectiveActivity.length === 0 ? (
            <div className="border border-border bg-card p-6 text-center">
              <FiBookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No lessons completed yet. Start your first lesson to track progress.</p>
            </div>
          ) : (
            <div className="border border-border bg-card divide-y divide-border">
              {effectiveActivity.slice(0, 5).map((item, i) => (
                <div key={i} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FiCheck className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{item.lessonTitle}</p>
                      <p className="text-[10px] text-muted-foreground">{item.moduleName}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-muted-foreground">{formatDate(item.completedAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ── Lesson View ──
  function renderLesson() {
    const lesson = ALL_LESSONS.find(l => l.id === currentLessonId)
    const data = sampleMode ? SAMPLE_LESSON : lessonData

    return (
      <div className="flex-1 flex overflow-hidden">
        <div className={`overflow-y-auto ${chatOpen ? 'hidden md:block md:w-[65%]' : 'w-full'}`}>
          {lessonLoading && !sampleMode ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <FiLoader className="w-6 h-6 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Preparing your lesson...</p>
              <p className="text-xs text-muted-foreground">The Tutor Coordinator is assembling content from Curriculum and Code Teaching agents</p>
            </div>
          ) : lessonError && !sampleMode ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <FiX className="w-6 h-6 text-destructive" />
              <p className="text-sm text-destructive">{lessonError}</p>
              <button onClick={() => currentLessonId && startLesson(currentLessonId)} className="px-3 py-1.5 text-xs border border-border bg-secondary hover:bg-muted transition-colors">
                Retry
              </button>
            </div>
          ) : data ? (
            <div className="p-4 md:p-6 space-y-6 max-w-3xl">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{data.module_name ?? lesson?.moduleTitle ?? ''}</span>
                  <FiChevronRight className="w-3 h-3" />
                  <span className="text-foreground">{data.lesson_title ?? lesson?.title ?? ''}</span>
                </div>
                <h1 className="text-2xl font-bold">{data.lesson_title ?? lesson?.title ?? 'Lesson'}</h1>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  {(data.estimated_minutes ?? 0) > 0 && (
                    <span className="flex items-center gap-1"><FiClock className="w-3 h-3" />{data.estimated_minutes} min</span>
                  )}
                  <span className="flex items-center gap-1"><FiTarget className="w-3 h-3" />{Array.isArray(data.objectives) ? data.objectives.length : 0} objectives</span>
                </div>
              </div>

              {data.overview && (
                <div className="border-l-2 border-primary pl-4">
                  <p className="text-sm text-muted-foreground leading-relaxed">{formatInline(data.overview)}</p>
                </div>
              )}

              {Array.isArray(data.objectives) && data.objectives.length > 0 && (
                <div className="border border-border bg-card p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-primary mb-2 flex items-center gap-2">
                    <FiTarget className="w-3.5 h-3.5" /> Learning Objectives
                  </h2>
                  <ul className="space-y-1.5">
                    {data.objectives.map((obj, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <FiChevronRight className="w-3 h-3 text-accent mt-1 flex-shrink-0" />
                        <span>{formatInline(obj)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(data.sections) && data.sections.map((section, si) => (
                <div key={si} className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-border pb-2">
                    <span className="text-xs font-mono text-primary bg-secondary px-2 py-0.5">{section.section_number ?? si + 1}</span>
                    <h2 className="text-lg font-bold">{section.title ?? ''}</h2>
                  </div>

                  {section.explanation && (
                    <div className="text-sm text-muted-foreground leading-relaxed">
                      {renderMarkdown(section.explanation)}
                    </div>
                  )}

                  {Array.isArray(section.code_examples) && section.code_examples.map((ex, ei) => (
                    <div key={ei} className="space-y-2">
                      <CodeBlock code={ex.code ?? ''} language={ex.language ?? 'text'} title={ex.title} />
                      {ex.explanation && (
                        <p className="text-xs text-muted-foreground pl-3 border-l border-accent">{formatInline(ex.explanation)}</p>
                      )}
                    </div>
                  ))}

                  {section.python_comparison && (section.python_comparison.python_code || section.python_comparison.frontend_code) && (
                    <PythonComparisonBlock comparison={section.python_comparison} />
                  )}

                  {Array.isArray(section.key_takeaways) && section.key_takeaways.length > 0 && (
                    <div className="bg-secondary border border-border p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-accent mb-2">Key Takeaways</p>
                      <ul className="space-y-1">
                        {section.key_takeaways.map((kt, ki) => (
                          <li key={ki} className="flex items-start gap-2 text-xs text-muted-foreground">
                            <FiCheck className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
                            <span>{formatInline(kt)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}

              {Array.isArray(data.exercises) && data.exercises.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-primary flex items-center gap-2">
                    <FiCode className="w-4 h-4" /> Practice Exercises
                  </h2>
                  {data.exercises.map((ex, i) => (
                    <ExerciseCard key={i} exercise={ex} index={i} />
                  ))}
                </div>
              )}

              {Array.isArray(data.tips) && data.tips.length > 0 && (
                <div className="border border-border bg-card p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-primary mb-2 flex items-center gap-2">
                    <HiOutlineLightBulb className="w-3.5 h-3.5" /> Pro Tips
                  </h2>
                  <ul className="space-y-1.5">
                    {data.tips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <HiOutlineLightBulb className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" />
                        <span>{formatInline(tip)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(data.common_mistakes) && data.common_mistakes.length > 0 && (
                <div className="border border-destructive/30 bg-destructive/5 p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-destructive mb-2 flex items-center gap-2">
                    <FiX className="w-3.5 h-3.5" /> Common Mistakes
                  </h2>
                  <ul className="space-y-1.5">
                    {data.common_mistakes.map((mistake, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <FiX className="w-3 h-3 text-destructive mt-0.5 flex-shrink-0" />
                        <span>{formatInline(mistake)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {data.next_steps && (
                <div className="border-l-2 border-accent pl-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent mb-1">Next Steps</p>
                  <p className="text-sm text-muted-foreground">{formatInline(data.next_steps)}</p>
                </div>
              )}

              <div className="flex items-center justify-between py-4 border-t border-border">
                <button onClick={() => { if (prevLesson) startLesson(prevLesson.id) }} disabled={!prevLesson} className="flex items-center gap-1 text-xs px-3 py-2 border border-border bg-secondary hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                  <FiArrowLeft className="w-3 h-3" /> Previous
                </button>
                <button onClick={markComplete} className="flex items-center gap-1 text-xs px-4 py-2 bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity">
                  <FiCheck className="w-3 h-3" /> {effectiveCompleted.includes(currentLessonId ?? '') ? (nextLesson ? 'Next Lesson' : 'Back to Dashboard') : 'Mark Complete & Next'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
              <FiBook className="w-8 h-8" />
              <p className="text-sm">Select a lesson to begin</p>
            </div>
          )}
        </div>

        {chatOpen && (
          <div className={`flex flex-col border-l border-border bg-card ${chatOpen ? 'w-full md:w-[35%]' : ''}`}>
            <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-secondary flex-shrink-0">
              <div className="flex items-center gap-2">
                <FiMessageSquare className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-semibold uppercase tracking-wider">Ask Tutor</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setChatOpen(false)} className="p-1 text-muted-foreground hover:text-foreground transition-colors md:hidden">
                  <FiArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setChatOpen(false)} className="p-1 text-muted-foreground hover:text-foreground transition-colors hidden md:block">
                  <FiX className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {chatMessages.length === 0 && (
                <div className="text-center py-8">
                  <HiOutlineAcademicCap className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">Ask questions about this lesson.</p>
                  <p className="text-xs text-muted-foreground mt-1">The tutor has full context of your current material.</p>
                </div>
              )}
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] px-3 py-2 text-xs leading-relaxed ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground border border-border'}`}>
                    {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-secondary border border-border px-3 py-2 text-xs text-muted-foreground flex items-center gap-2">
                    <FiLoader className="w-3 h-3 animate-spin" /> Thinking...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="p-3 border-t border-border flex-shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage() } }}
                  placeholder="Ask a question..."
                  className="flex-1 bg-secondary border border-border px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                />
                <button onClick={sendChatMessage} disabled={!chatInput.trim() || chatLoading} className="px-3 py-2 bg-primary text-primary-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-opacity">
                  <FiSend className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {!chatOpen && (
          <button onClick={() => setChatOpen(true)} className="fixed bottom-4 right-4 md:relative md:bottom-auto md:right-auto md:self-end md:m-2 w-10 h-10 bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 transition-opacity z-30">
            <FiMessageSquare className="w-4 h-4" />
          </button>
        )}
      </div>
    )
  }

  // ── Progress View ──
  function renderProgress() {
    const topicsCount = LEARNING_PATH.filter(m => getModuleProgress(m.id) === 100).length
    const timeEstimate = effectiveCompleted.length * 25

    return (
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Progress Dashboard</h1>
            <p className="text-xs text-muted-foreground">Track your learning journey and share updates</p>
          </div>
          <button onClick={() => { setEmailModalOpen(true); setEmailResult(null); setEmailError(null) }} className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity self-start">
            <FiMail className="w-3.5 h-3.5" /> Send Progress Update
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { icon: <FiBook className="w-4 h-4" />, label: 'Lessons Completed', value: `${effectiveCompleted.length}/${TOTAL_LESSONS}`, color: 'text-primary' },
            { icon: <FiTrendingUp className="w-4 h-4" />, label: 'Current Streak', value: `${effectiveStreak} days`, color: 'text-accent' },
            { icon: <FiAward className="w-4 h-4" />, label: 'Topics Mastered', value: `${topicsCount}/${LEARNING_PATH.length}`, color: 'text-[hsl(190,81%,67%)]' },
            { icon: <FiClock className="w-4 h-4" />, label: 'Time Spent', value: `~${timeEstimate} min`, color: 'text-[hsl(261,100%,75%)]' },
          ].map((stat, i) => (
            <div key={i} className="border border-border bg-card p-4">
              <div className={`mb-2 ${stat.color}`}>{stat.icon}</div>
              <p className="text-xl font-bold">{stat.value}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{stat.label}</p>
            </div>
          ))}
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Completed Lessons</h2>
          {effectiveCompleted.length === 0 ? (
            <div className="border border-border bg-card p-6 text-center">
              <p className="text-sm text-muted-foreground">No lessons completed yet. Start learning to see your progress here.</p>
            </div>
          ) : (
            <div className="border border-border bg-card overflow-x-auto">
              <div className="grid grid-cols-3 px-4 py-2 border-b border-border bg-secondary text-[10px] font-semibold uppercase tracking-wider text-muted-foreground min-w-[400px]">
                <span>Lesson</span>
                <span>Module</span>
                <span>Completed</span>
              </div>
              {effectiveCompleted.map((id) => {
                const l = ALL_LESSONS.find(al => al.id === id)
                const act = effectiveActivity.find(a => a.lessonTitle === l?.title)
                return (
                  <div key={id} className="grid grid-cols-3 px-4 py-2.5 border-b border-border last:border-b-0 text-xs min-w-[400px]">
                    <span className="flex items-center gap-1.5 font-medium"><FiCheck className="w-3 h-3 text-accent flex-shrink-0" />{l?.title ?? id}</span>
                    <span className="text-muted-foreground">{l?.moduleTitle ?? ''}</span>
                    <span className="text-muted-foreground">{act ? formatDate(act.completedAt) : '--'}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Key Concepts Learned</h2>
          <div className="flex flex-wrap gap-2">
            {effectiveCompleted.length === 0 ? (
              <p className="text-xs text-muted-foreground">Complete lessons to unlock concept badges.</p>
            ) : (
              effectiveCompleted.map((id) => {
                const l = ALL_LESSONS.find(al => al.id === id)
                return (
                  <span key={id} className="px-2 py-1 text-[10px] font-mono bg-secondary border border-border text-accent uppercase tracking-wider">
                    {l?.title ?? id}
                  </span>
                )
              })
            )}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Module Progress</h2>
          <div className="space-y-2">
            {LEARNING_PATH.map(mod => {
              const p = getModuleProgress(mod.id)
              return (
                <div key={mod.id} className="border border-border bg-card p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <ModuleIcon type={mod.icon} className="w-3.5 h-3.5 text-accent" />
                      <span className="text-xs font-semibold">{mod.title}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground">{p}%</span>
                  </div>
                  <div className="h-1 bg-secondary">
                    <div className="h-full bg-accent transition-all duration-500" style={{ width: `${p}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {emailModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
            <div className="bg-card border border-border w-full max-w-md mx-4">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-secondary">
                <div className="flex items-center gap-2">
                  <FiMail className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold">Send Progress Update</span>
                </div>
                <button onClick={() => setEmailModalOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-4">
                {emailResult ? (
                  <div className="space-y-3">
                    <div className={`p-3 border ${emailResult.email_sent ? 'border-accent bg-accent/5' : 'border-destructive bg-destructive/5'}`}>
                      <div className="flex items-center gap-2 mb-1">
                        {emailResult.email_sent ? <FiCheck className="w-4 h-4 text-accent" /> : <FiX className="w-4 h-4 text-destructive" />}
                        <span className="text-sm font-semibold">{emailResult.status_message ?? (emailResult.email_sent ? 'Email sent!' : 'Failed to send')}</span>
                      </div>
                      {emailResult.recipient && <p className="text-xs text-muted-foreground">To: {emailResult.recipient}</p>}
                      {emailResult.subject && <p className="text-xs text-muted-foreground">Subject: {emailResult.subject}</p>}
                      {emailResult.body_preview && (
                        <div className="mt-2 p-2 bg-secondary border border-border text-xs text-muted-foreground max-h-32 overflow-y-auto">
                          {renderMarkdown(emailResult.body_preview)}
                        </div>
                      )}
                    </div>
                    <button onClick={() => setEmailModalOpen(false)} className="w-full py-2 text-xs font-semibold border border-border bg-secondary hover:bg-muted transition-colors">
                      Close
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">Recipient Email *</label>
                      <input
                        type="email"
                        value={emailForm.recipient}
                        onChange={(e) => setEmailForm(prev => ({ ...prev, recipient: e.target.value }))}
                        placeholder="colleague@example.com"
                        className="w-full bg-secondary border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">Subject</label>
                      <input
                        type="text"
                        value={emailForm.subject}
                        onChange={(e) => setEmailForm(prev => ({ ...prev, subject: e.target.value }))}
                        className="w-full bg-secondary border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">Additional Notes (optional)</label>
                      <textarea
                        value={emailForm.body}
                        onChange={(e) => setEmailForm(prev => ({ ...prev, body: e.target.value }))}
                        placeholder="Any extra context or message..."
                        rows={3}
                        className="w-full bg-secondary border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary resize-none"
                      />
                    </div>
                    <div className="p-3 bg-secondary border border-border">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Preview: Progress Data</p>
                      <p className="text-xs text-muted-foreground">
                        {effectiveCompleted.length}/{TOTAL_LESSONS} lessons completed | {effectiveStreak}-day streak | Current: {getCurrentModuleTitle()}
                      </p>
                    </div>
                    {emailError && (
                      <div className="p-2 border border-destructive bg-destructive/5 text-xs text-destructive">{emailError}</div>
                    )}
                    <div className="flex gap-2">
                      <button onClick={() => setEmailModalOpen(false)} className="flex-1 py-2 text-xs font-semibold border border-border bg-secondary hover:bg-muted transition-colors">
                        Cancel
                      </button>
                      <button onClick={sendProgressEmail} disabled={!emailForm.recipient.trim() || emailSending} className="flex-1 py-2 text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed transition-opacity flex items-center justify-center gap-1.5">
                        {emailSending ? <><FiLoader className="w-3 h-3 animate-spin" /> Sending...</> : <><FiSend className="w-3 h-3" /> Send Email</>}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── Main Render ──
  return (
    <InlineErrorBoundary>
      <div className="min-h-screen h-screen flex flex-col bg-background text-foreground font-sans">
        <header className="h-11 border-b border-border bg-card flex items-center justify-between px-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => { setSidebarOpen(!sidebarOpen); setMobileSidebarOpen(!mobileSidebarOpen) }} className="text-muted-foreground hover:text-foreground transition-colors">
              <FiMenu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <VscTerminal className="w-4 h-4 text-primary" />
              <span className="text-sm font-bold tracking-tight hidden sm:inline">frontend_tutor</span>
              <span className="text-xs text-muted-foreground font-mono hidden sm:inline">v1.0</span>
            </div>
          </div>
          <nav className="flex items-center gap-1">
            {([
              { id: 'dashboard' as ViewType, label: 'Dashboard', icon: <FiLayout className="w-3.5 h-3.5" /> },
              { id: 'lesson' as ViewType, label: 'Lesson', icon: <FiBookOpen className="w-3.5 h-3.5" /> },
              { id: 'progress' as ViewType, label: 'Progress', icon: <FiTrendingUp className="w-3.5 h-3.5" /> },
            ]).map(tab => (
              <button key={tab.id} onClick={() => setView(tab.id)} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${view === tab.id ? 'bg-secondary text-primary border-b-2 border-primary' : 'text-muted-foreground hover:text-foreground'}`}>
                {tab.icon}
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider hidden sm:inline">Sample</span>
              <button onClick={() => setSampleMode(!sampleMode)} className={`w-8 h-4 flex items-center px-0.5 transition-colors ${sampleMode ? 'bg-accent justify-end' : 'bg-secondary justify-start'}`}>
                <span className="w-3 h-3 bg-foreground block" />
              </button>
            </label>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden relative">
          {sidebarOpen && (
            <aside className="hidden lg:flex w-60 border-r border-border bg-card flex-shrink-0 flex-col">
              {renderSidebar()}
            </aside>
          )}

          {mobileSidebarOpen && (
            <div className="absolute inset-0 z-40 flex lg:hidden">
              <div className="w-64 bg-card border-r border-border flex flex-col h-full">
                {renderSidebar()}
              </div>
              <div className="flex-1 bg-black/40" onClick={() => setMobileSidebarOpen(false)} />
            </div>
          )}

          {view === 'dashboard' && renderDashboard()}
          {view === 'lesson' && renderLesson()}
          {view === 'progress' && renderProgress()}
        </div>
      </div>
    </InlineErrorBoundary>
  )
}
