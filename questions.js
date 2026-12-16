/**
 * QuizMaster — Dynamic Question Bank & Loader (questions.js)
 * Built-in 7 Computer Engineering domains (76 curated MCQs) plus dynamic discovery
 * of uploaded question sets and custom domains stored in localStorage.
 */

(function (global) {
  "use strict";

  const BUILTIN_CATEGORIES = [
    {
      id: "python",
      name: "Python",
      shortName: "Python",
      icon: "py",
      description:
        "Python internals, decorators, async/await, OOP, generators, and backend engineering.",
      topics: ["Decorators", "AsyncIO", "GIL & Memory", "OOP"]
    },
    {
      id: "dsa",
      name: "DSA",
      shortName: "DSA",
      icon: "O(n)",
      description:
        "Data Structures & Algorithms: arrays, trees, graphs, heaps, sorting, and Big-O complexity.",
      topics: ["Trees & Graphs", "Sorting", "Heaps", "Big-O"]
    },
    {
      id: "html-css",
      name: "HTML & CSS",
      shortName: "HTML/CSS",
      icon: "</>",
      description:
        "Semantic HTML5, accessibility, CSS Flexbox/Grid, specificity, box model, and responsive design.",
      topics: ["Flexbox & Grid", "Specificity", "Semantic HTML", "Responsive UI"]
    },
    {
      id: "javascript",
      name: "JavaScript",
      shortName: "JavaScript",
      icon: "JS",
      description:
        "Closures, event loop, ES6+ semantics, DOM propagation, promises, and hoisting.",
      topics: ["Event Loop", "Closures", "Promises", "DOM & Scope"]
    },
    {
      id: "java",
      name: "Java Programming",
      shortName: "Java",
      icon: "JVM",
      description:
        "Core Java, JVM memory model, OOP polymorphism, collections, exceptions, and streams.",
      topics: ["JVM & GC", "Collections", "OOP & Interfaces", "Multithreading"]
    },
    {
      id: "software-eng",
      name: "Software Engineering",
      shortName: "SE & Git",
      icon: "git",
      description:
        "Git workflows, REST APIs, System Design, SOLID principles, testing, and Linux CLI.",
      topics: ["Git Workflows", "REST & HTTP", "System Design", "Testing"]
    },
    {
      id: "cs-core",
      name: "CS Core (OS & DBMS)",
      shortName: "CS Core",
      icon: "OS",
      description:
        "Operating Systems concurrency, virtual memory, DBMS ACID/indexing, and TCP/IP networking.",
      topics: ["OS & Deadlocks", "Virtual Memory", "DBMS & SQL", "TCP/IP"]
    }
  ];

  const DEFAULT_QUESTIONS = [
    /* ======================================================================
       1. PYTHON (12 Questions)
       ====================================================================== */
    {
      id: "py-1",
      category: "python",
      question: "What is the primary impact of CPython's Global Interpreter Lock (GIL) on multi-threaded programs?",
      options: [
        "Only one thread executes Python bytecode at a time per process",
        "Threads cannot share heap memory within the same process",
        "Asyncio coroutines cannot perform non-blocking network I/O",
        "Multiprocessing is prevented from spawning worker processes"
      ],
      correctIndex: 0,
      explanation:
        "CPython's GIL allows only one native thread to execute Python bytecode at once per process; CPU-bound tasks use multiprocessing instead."
    },
    {
      id: "py-2",
      category: "python",
      question: "What does `functools.wraps(func)` accomplish inside a Python decorator?",
      options: [
        "Memoizes return values of the decorated function automatically",
        "Copies metadata such as `__name__` and `__doc__` to the wrapper",
        "Converts a synchronous function into an `async` coroutine",
        "Enforces runtime type checking on function arguments"
      ],
      correctIndex: 1,
      explanation:
        "Without `@functools.wraps(func)`, the wrapper replaces the original function's `__name__` and `__doc__`, breaking introspection."
    },
    {
      id: "py-3",
      category: "python",
      question: "What is printed by `def f(x, arr=[]): arr.append(x); return arr` when called twice as `f(1)` then `f(2)`?",
      options: [
        "`[1]` then `[2]`",
        "`[1]` then `[1, 2]`",
        "`[1]` then `TypeError`",
        "`[]` then `[2]`"
      ],
      correctIndex: 1,
      explanation:
        "Default mutable arguments in Python are evaluated once at function definition time, so `arr` persists across invocations."
    },
    {
      id: "py-4",
      category: "python",
      question: "Which memory management mechanism handles cyclic object references that reference counting alone cannot free in CPython?",
      options: [
        "Mark-and-sweep generational garbage collector",
        "Manual `del` deallocation at scope exit",
        "Stack unwinding via `__slots__`",
        "Copy-on-write page tables"
      ],
      correctIndex: 0,
      explanation:
        "CPython pairs reference counting with a generational cyclic garbage collector to reclaim reference cycles."
    },
    {
      id: "py-5",
      category: "python",
      question: "In Python `asyncio`, what happens if you execute a blocking `time.sleep(5)` inside an `async def` coroutine?",
      options: [
        "The event loop automatically moves it to a thread pool",
        "Only the current coroutine pauses while other tasks run normally",
        "The entire event loop freezes for 5 seconds, stalling all tasks",
        "Python raises a `RuntimeWarning` and skips the sleep"
      ],
      correctIndex: 2,
      explanation:
        "`time.sleep()` blocks the OS thread running the event loop. Use `await asyncio.sleep(5)` instead."
    },
    {
      id: "py-6",
      category: "python",
      question: "What is the key benefit of defining `__slots__` on a Python class?",
      options: [
        "Prevents subclasses from overriding methods",
        "Eliminates per-instance `__dict__` to reduce memory overhead",
        "Automatically makes instances immutable like `namedtuple`",
        "Enables structural pattern matching without `__match_args__`"
      ],
      correctIndex: 1,
      explanation:
        "`__slots__` allocates fixed storage for attributes instead of a dynamic `__dict__`, reducing per-instance memory usage."
    },
    {
      id: "py-7",
      category: "python",
      question: "What distinguishes a generator function using `yield` from a regular function returning a list?",
      options: [
        "Generators evaluate elements lazily one at a time, preserving state",
        "Generators run in parallel across multiple CPU cores",
        "Generators allow random indexing via `gen[i]` in O(1) time",
        "Generators store all intermediate values in a tuple"
      ],
      correctIndex: 0,
      explanation:
        "A generator suspends execution at `yield` and resumes on `next()`, producing values lazily with O(1) memory."
    },
    {
      id: "py-8",
      category: "python",
      question: "Which Python dunder methods are invoked when using the `with` context manager statement?",
      options: [
        "`__init__` and `__del__`",
        "`__enter__` and `__exit__`",
        "`__open__` and `__close__`",
        "`__iter__` and `__next__`"
      ],
      correctIndex: 1,
      explanation:
        "Context managers implement `__enter__()` and `__exit__(exc_type, exc_val, exc_tb)` to guarantee cleanup."
    },
    {
      id: "py-9",
      category: "python",
      question: "What is the average-case time complexity of membership testing `key in my_dict` in Python?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
      correctIndex: 0,
      explanation:
        "Python dictionaries use hash tables, giving O(1) average time complexity for lookup."
    },
    {
      id: "py-10",
      category: "python",
      question: "In Python OOP, what algorithm does Method Resolution Order (MRO) use for multiple inheritance?",
      options: [
        "Depth-first left-to-right search without deduplication",
        "Breadth-first search across parent classes",
        "C3 Linearization algorithm",
        "Alphabetical class name resolution"
      ],
      correctIndex: 2,
      explanation:
        "Python 3 uses C3 Linearization (`ClassName.mro()`) for monotonic inheritance resolution."
    },
    {
      id: "py-11",
      category: "python",
      question: "Why is ASGI preferred over WSGI for modern Python backends like FastAPI?",
      options: [
        "ASGI supports asynchronous I/O, WebSockets, and HTTP/2 natively",
        "WSGI cannot run behind reverse proxies like Nginx",
        "ASGI compiles Python code directly to native C binaries",
        "WSGI only supports JSON payloads and not form data"
      ],
      correctIndex: 0,
      explanation:
        "WSGI is synchronous, whereas ASGI provides an async interface supporting WebSockets and high-concurrency handlers."
    },
    {
      id: "py-12",
      category: "python",
      question: "What is the difference between `is` and `==` in Python?",
      options: [
        "`is` compares object memory identity (`id()`), while `==` compares value equality (`__eq__`)",
        "`is` compares value equality, while `==` compares types",
        "They are identical for all objects except `None`",
        "`is` performs deep recursive comparison on nested lists"
      ],
      correctIndex: 0,
      explanation:
        "`a is b` checks `id(a) == id(b)`, whereas `a == b` delegates to `a.__eq__(b)`."
    },

    /* ======================================================================
       2. DSA — DATA STRUCTURES & ALGORITHMS (10 Questions)
       ====================================================================== */
    {
      id: "dsa-1",
      category: "dsa",
      question: "What is the worst-case time complexity of QuickSort vs MergeSort on an array of size `n`?",
      options: [
        "QuickSort: O(n²), MergeSort: O(n log n)",
        "QuickSort: O(n log n), MergeSort: O(n²)",
        "Both have O(n log n) worst-case time complexity",
        "QuickSort: O(n), MergeSort: O(n log n)"
      ],
      correctIndex: 0,
      explanation:
        "Unbalanced partitions degrade QuickSort to O(n²), whereas MergeSort guarantees O(n log n) in all cases."
    },
    {
      id: "dsa-2",
      category: "dsa",
      question: "Which data structure is most suitable for implementing Breadth-First Search (BFS) on a graph?",
      options: ["FIFO Queue", "LIFO Stack", "Min-Heap", "Disjoint Set (Union-Find)"],
      correctIndex: 0,
      explanation:
        "BFS visits vertices level by level in order of discovery, requiring a First-In-First-Out queue."
    },
    {
      id: "dsa-3",
      category: "dsa",
      question: "What is the time complexity of extracting the minimum element and restoring the heap property in a binary Min-Heap of `n` elements?",
      options: ["O(log n)", "O(1)", "O(n)", "O(n log n)"],
      correctIndex: 0,
      explanation:
        "Extracting the root replaces it with the last leaf and bubbles down along tree height `log2(n)`."
    },
    {
      id: "dsa-4",
      category: "dsa",
      question: "Which traversal of a Binary Search Tree (BST) yields node values in non-decreasing sorted order?",
      options: ["Inorder traversal", "Preorder traversal", "Postorder traversal", "Level-order traversal"],
      correctIndex: 0,
      explanation:
        "Inorder traversal (Left → Root → Right) visits BST nodes in ascending sorted order."
    },
    {
      id: "dsa-5",
      category: "dsa",
      question: "Which algorithm finds the shortest path from a single source in a weighted graph with non-negative edge weights?",
      options: [
        "Dijkstra's Algorithm",
        "Kruskal's Algorithm",
        "Prim's Algorithm",
        "Floyd's Cycle Detection"
      ],
      correctIndex: 0,
      explanation:
        "Dijkstra's greedy priority-queue algorithm computes shortest paths when all edge weights are non-negative."
    },
    {
      id: "dsa-6",
      category: "dsa",
      question: "What is the minimum number of stacks required to implement a FIFO Queue?",
      options: ["2 stacks", "1 stack", "3 stacks", "4 stacks"],
      correctIndex: 0,
      explanation:
        "Two stacks (an input stack and an output stack) implement a queue with amortized O(1) enqueue and dequeue."
    },
    {
      id: "dsa-7",
      category: "dsa",
      question: "Which technique detects a cycle in a singly linked list in O(n) time and O(1) auxiliary space?",
      options: [
        "Floyd's Tortoise and Hare (two pointers)",
        "Storing visited nodes in a HashSet",
        "Reversing the linked list repeatedly",
        "Binary search on node addresses"
      ],
      correctIndex: 0,
      explanation:
        "Slow (+1) and fast (+2) pointers are guaranteed to meet if a cycle exists, using only O(1) extra memory."
    },
    {
      id: "dsa-8",
      category: "dsa",
      question: "What is the worst-case time complexity of searching for an element in a sorted array using Binary Search?",
      options: ["O(log n)", "O(1)", "O(n)", "O(√n)"],
      correctIndex: 0,
      explanation:
        "Binary search halves the search interval on each comparison, completing in at most ⌈log2(n)⌉ + 1 steps."
    },
    {
      id: "dsa-9",
      category: "dsa",
      question: "Which data structure is best suited for prefix autocomplete and dictionary word lookups?",
      options: ["Trie (Prefix Tree)", "Doubly Linked List", "Circular Queue", "Adjacency Matrix"],
      correctIndex: 0,
      explanation:
        "A Trie stores characters along shared prefix paths, allowing O(L) lookup where L is word length."
    },
    {
      id: "dsa-10",
      category: "dsa",
      question: "In Dynamic Programming, what two properties must a problem satisfy to be solved with memoization or tabulation?",
      options: [
        "Optimal substructure and overlapping subproblems",
        "Greedy choice property and sorted input",
        "Bipartite graph structure and acyclic edges",
        "Constant space and divide-and-conquer independence"
      ],
      correctIndex: 0,
      explanation:
        "Dynamic Programming avoids recomputing overlapping subproblems when optimal solutions build from optimal sub-solutions."
    },

    /* ======================================================================
       3. HTML & CSS (10 Questions)
       ====================================================================== */
    {
      id: "hc-1",
      category: "html-css",
      question: "Which CSS selector has the highest specificity?",
      options: ["#navbar .link", ".navbar .link.active", "header nav a", "div > ul > li > a:hover"],
      correctIndex: 0,
      explanation:
        "An ID selector (`#navbar`) contributes `(0,1,0,0)` specificity, outweighing any number of class or element selectors."
    },
    {
      id: "hc-2",
      category: "html-css",
      question: "What does `box-sizing: border-box;` change in the CSS Box Model?",
      options: [
        "Includes `padding` and `border` inside the declared `width` and `height`",
        "Excludes `padding` and `border` from total element width",
        "Collapses vertical `margin` between sibling flex items",
        "Removes default browser `outline` on focus"
      ],
      correctIndex: 0,
      explanation:
        "With `border-box`, an element's declared `width` encompasses content, padding, and border, preventing layout overflow."
    },
    {
      id: "hc-3",
      category: "html-css",
      question: "In CSS Flexbox, which property aligns flex items along the cross axis?",
      options: ["`align-items`", "`justify-content`", "`flex-direction`", "`flex-wrap`"],
      correctIndex: 0,
      explanation:
        "`justify-content` aligns along the main axis, whereas `align-items` aligns along the perpendicular cross axis."
    },
    {
      id: "hc-4",
      category: "html-css",
      question: "Why is using semantic HTML tags like `<main>`, `<nav>`, and `<article>` important instead of generic `<div>` tags?",
      options: [
        "Improves screen-reader accessibility, landmark navigation, and SEO",
        "Automatically applies Flexbox styling without CSS",
        "Prevents JavaScript from modifying child elements",
        "Makes HTML files compress to smaller byte sizes in HTTP/1.1"
      ],
      correctIndex: 0,
      explanation:
        "Semantic landmarks give assistive technologies and search engines structural meaning."
    },
    {
      id: "hc-5",
      category: "html-css",
      question: "In CSS Grid, what does `grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));` achieve?",
      options: [
        "Creates responsive columns at least 240px wide that wrap automatically without media queries",
        "Locks the grid permanently to 240 columns",
        "Hides overflow items beyond the first row",
        "Forces all rows to have equal 240px height"
      ],
      correctIndex: 0,
      explanation:
        "`repeat(auto-fit, minmax(240px, 1fr))` fluidly fits as many ≥240px columns as available container width allows."
    },
    {
      id: "hc-6",
      category: "html-css",
      question: "What is the purpose of the `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">` tag?",
      options: [
        "Instructs mobile browsers to match the layout viewport width to the device's CSS pixels",
        "Enables hardware-accelerated WebGL rendering",
        "Prevents users from scrolling horizontally on desktop",
        "Caches CSS stylesheets offline automatically"
      ],
      correctIndex: 0,
      explanation:
        "Without the viewport meta tag, mobile browsers render pages at a virtual ~980px desktop width and zoom out."
    },
    {
      id: "hc-7",
      category: "html-css",
      question: "How does `position: sticky; top: 0;` behave compared to `position: fixed; top: 0;`?",
      options: [
        "`sticky` scrolls normally until hitting `top: 0` within its parent container, then sticks",
        "`sticky` removes the element completely from document flow at all times",
        "`fixed` stays strictly bounded inside its immediate parent `<div>`",
        "Both behave identically across all scroll containers"
      ],
      correctIndex: 0,
      explanation:
        "`sticky` toggles between relative and fixed behavior based on scroll position inside its nearest scrolling ancestor."
    },
    {
      id: "hc-8",
      category: "html-css",
      question: "Which HTML attribute associates a `<label>` explicitly with an `<input>` for accessibility and click focus?",
      options: ["`for` matching the input's `id`", "`name` matching the input's `type`", "`aria-role` matching the form `action`", "`data-target` matching the `class`"],
      correctIndex: 0,
      explanation:
        "Setting `<label for=\"email\">` to match `<input id=\"email\">` announces the label to screen readers and focuses the input on click."
    },
    {
      id: "hc-9",
      category: "html-css",
      question: "What is the difference between `1rem` and `1em` in CSS?",
      options: [
        "`rem` is relative to the root `<html>` font size; `em` is relative to the element's inherited font size",
        "`em` is always equal to `16px`; `rem` depends on viewport width",
        "`rem` only works for padding; `em` only works for font sizes",
        "They are identical in all nested elements"
      ],
      correctIndex: 0,
      explanation:
        "`rem` prevents compounding scale issues across deeply nested elements by anchoring to the root `<html>` font size."
    },
    {
      id: "hc-10",
      category: "html-css",
      question: "Which HTML attribute on `<script src=\"app.js\">` downloads the script in parallel and executes it in order after HTML parsing completes?",
      options: ["`defer`", "`async`", "`nomodule`", "`preload`"],
      correctIndex: 0,
      explanation:
        "`defer` fetches asynchronously without blocking HTML parsing and runs scripts in document order before `DOMContentLoaded`."
    },

    /* ======================================================================
       4. JAVASCRIPT (12 Questions)
       ====================================================================== */
    {
      id: "js-1",
      category: "javascript",
      question: "In the JavaScript Event Loop, which queue is drained completely before the next macrotask runs?",
      options: [
        "The Microtask Queue (e.g., `Promise.then`, `queueMicrotask`)",
        "The `setTimeout` callback queue",
        "The `requestAnimationFrame` callback list",
        "The DOM `click` event queue"
      ],
      correctIndex: 0,
      explanation:
        "After the call stack clears, the event loop empties the entire microtask queue before picking the next macrotask."
    },
    {
      id: "js-2",
      category: "javascript",
      question: "What will `console.log(a); let a = 10;` output in strict ES6+ JavaScript?",
      options: [
        "`undefined`",
        "`10`",
        "`ReferenceError` due to the Temporal Dead Zone (TDZ)",
        "`SyntaxError` during parsing"
      ],
      correctIndex: 2,
      explanation:
        "`let` and `const` are hoisted to block scope but remain uninitialized in the Temporal Dead Zone until execution reaches the declaration."
    },
    {
      id: "js-3",
      category: "javascript",
      question: "What is a closure in JavaScript?",
      options: [
        "A function bundled together with references to its surrounding lexical environment",
        "An immediately invoked function that cannot accept parameters",
        "A block scope created exclusively by `try/catch` statements",
        "A mechanism that freezes object properties against mutation"
      ],
      correctIndex: 0,
      explanation:
        "A closure gives an inner function persistent access to variables in its outer lexical scope even after the outer function returns."
    },
    {
      id: "js-4",
      category: "javascript",
      question: "Which method runs promises concurrently and resolves with an array of all outcomes even if some reject?",
      options: ["`Promise.all()`", "`Promise.race()`", "`Promise.allSettled()`", "`Promise.any()`"],
      correctIndex: 2,
      explanation:
        "`Promise.allSettled()` waits for every promise to settle without short-circuiting on rejection."
    },
    {
      id: "js-5",
      category: "javascript",
      question: "How does Event Delegation improve performance in DOM-heavy web applications?",
      options: [
        "Attaches one listener on a parent element relying on event bubbling",
        "Prevents the browser from triggering layout reflows during scrolling",
        "Executes DOM listeners on a background Web Worker thread",
        "Caches `document.querySelector` results inside `localStorage`"
      ],
      correctIndex: 0,
      explanation:
        "A single listener on a container can inspect `event.target` via bubbling instead of binding hundreds of child listeners."
    },
    {
      id: "js-6",
      category: "javascript",
      question: "How is `this` bound inside an ES6 arrow function?",
      options: [
        "Dynamically to the object that called the function",
        "Lexically inherited from the enclosing scope at definition time",
        "Always bound to the global `window` object",
        "Rebindable using `.call()` or `.apply()`"
      ],
      correctIndex: 1,
      explanation:
        "Arrow functions capture `this` lexically from their enclosing scope and ignore `.call`/`.bind`."
    },
    {
      id: "js-7",
      category: "javascript",
      question: "What is the execution order of: `console.log(1); setTimeout(() => console.log(2), 0); Promise.resolve().then(() => console.log(3)); console.log(4);`?",
      options: ["`1, 4, 3, 2`", "`1, 2, 3, 4`", "`1, 4, 2, 3`", "`1, 3, 4, 2`"],
      correctIndex: 0,
      explanation:
        "Synchronous logs (`1`, `4`) run first, followed by microtask (`3`), then macrotask (`2`)."
    },
    {
      id: "js-8",
      category: "javascript",
      question: "What does `event.stopPropagation()` do versus `event.preventDefault()`?",
      options: [
        "`stopPropagation()` halts bubbling/capturing; `preventDefault()` cancels native browser action",
        "`stopPropagation()` cancels form submission; `preventDefault()` stops bubbling",
        "Both methods stop all other listeners on the same element from firing",
        "They are aliases introduced for cross-browser compatibility"
      ],
      correctIndex: 0,
      explanation:
        "`stopPropagation()` stops DOM tree traversal; `preventDefault()` cancels default actions like form submission."
    },
    {
      id: "js-9",
      category: "javascript",
      question: "Why does `const clone = { ...original }` NOT perform a deep copy of nested objects?",
      options: [
        "Spread syntax copies top-level properties by value and nested objects by reference",
        "Spread syntax ignores enumerable properties on prototypes and arrays",
        "Spread syntax converts nested objects into JSON strings",
        "Spread syntax only copies `Symbol` keys"
      ],
      correctIndex: 0,
      explanation:
        "Object spread performs a shallow clone; nested references still point to the same heap objects."
    },
    {
      id: "js-10",
      category: "javascript",
      question: "In browser CORS preflight checks, which HTTP method does the browser automatically send before non-simple requests?",
      options: ["`HEAD`", "`OPTIONS`", "`TRACE`", "`CONNECT`"],
      correctIndex: 1,
      explanation:
        "Browsers issue an HTTP `OPTIONS` preflight request to verify server CORS permissions."
    },
    {
      id: "js-11",
      category: "javascript",
      question: "What is the difference between `debounce` and `throttle` for high-frequency events like `scroll` or `input`?",
      options: [
        "Debounce waits until activity pauses for N ms; throttle executes at most once every N ms",
        "Throttle waits until activity pauses; debounce runs at fixed intervals",
        "Debounce cancels network requests; throttle queues them",
        "Throttle only works on keyboard events"
      ],
      correctIndex: 0,
      explanation:
        "Debouncing delays until inactivity (search inputs), while throttling enforces a regular maximum execution rate."
    },
    {
      id: "js-12",
      category: "javascript",
      question: "What does `0 == false` evaluate to vs `0 === false` in JavaScript?",
      options: ["`true` and `false`", "`false` and `false`", "`true` and `true`", "`false` and `true`"],
      correctIndex: 0,
      explanation:
        "Loose equality (`==`) coerces `false` to `0`, whereas strict equality (`===`) checks both type and value."
    },

    /* ======================================================================
       5. JAVA PROGRAMMING (10 Questions)
       ====================================================================== */
    {
      id: "java-1",
      category: "java",
      question: "What is the key difference between `String`, `StringBuilder`, and `StringBuffer` in Java?",
      options: [
        "`String` is immutable; `StringBuilder` is mutable & non-synchronized; `StringBuffer` is mutable & thread-safe",
        "`String` is mutable; `StringBuilder` is immutable; `StringBuffer` only stores ASCII characters",
        "`StringBuilder` is synchronized across threads while `StringBuffer` is not",
        "All three allocate characters exclusively on the JVM stack"
      ],
      correctIndex: 0,
      explanation:
        "Use `String` for immutable literals, `StringBuilder` for fast single-threaded concatenation, and `StringBuffer` when thread synchronization is needed."
    },
    {
      id: "java-2",
      category: "java",
      question: "Why must you override `hashCode()` whenever you override `equals()` in a Java class?",
      options: [
        "Equal objects must return identical hash codes for hash-based collections like `HashMap` and `HashSet`",
        "The Java compiler fails with a syntax error otherwise",
        "Garbage collection relies on `hashCode()` to free unreachable objects",
        "`equals()` internally calls `hashCode()` automatically"
      ],
      correctIndex: 0,
      explanation:
        "Violating the `equals`/`hashCode` contract causes `HashMap` and `HashSet` lookups to fail because equal objects land in different buckets."
    },
    {
      id: "java-3",
      category: "java",
      question: "Which Java collection maintains insertion order and allows O(1) average lookup by key?",
      options: ["`LinkedHashMap`", "`TreeMap`", "`HashSet`", "`PriorityQueue`"],
      correctIndex: 0,
      explanation:
        "`LinkedHashMap` combines a hash table with a doubly linked list to preserve insertion (or access) order."
    },
    {
      id: "java-4",
      category: "java",
      question: "What distinguishes checked exceptions from unchecked exceptions (`RuntimeException`) in Java?",
      options: [
        "Checked exceptions must be caught or declared with `throws` at compile time; unchecked exceptions do not",
        "Unchecked exceptions cannot be caught in a `try/catch` block",
        "Checked exceptions terminate the JVM immediately without running `finally`",
        "Only checked exceptions inherit from `Throwable`"
      ],
      correctIndex: 0,
      explanation:
        "The compiler enforces handling or declaring checked exceptions (e.g., `IOException`), whereas `RuntimeException` subclasses are unchecked."
    },
    {
      id: "java-5",
      category: "java",
      question: "Which JVM memory area stores object instances and arrays shared across all threads?",
      options: ["Heap", "JVM Stack", "Program Counter (PC) Register", "Native Method Stack"],
      correctIndex: 0,
      explanation:
        "Each thread has its own stack and PC register, while all threads share the Heap where objects are allocated and garbage-collected."
    },
    {
      id: "java-6",
      category: "java",
      question: "What does the `final` keyword prevent when applied to a Java class, method, and variable respectively?",
      options: [
        "Class: cannot be subclassed; Method: cannot be overridden; Variable: cannot be reassigned",
        "Class: cannot be instantiated; Method: cannot be overloaded; Variable: becomes deep-immutable",
        "Class: stored off-heap; Method: runs asynchronously; Variable: cleared on GC",
        "Class: single-threaded only; Method: static binding; Variable: nullable"
      ],
      correctIndex: 0,
      explanation:
        "`final` blocks inheritance on classes, overriding on methods, and reference reassignment on variables."
    },
    {
      id: "java-7",
      category: "java",
      question: "What is the time complexity of `ArrayList.get(index)` vs `LinkedList.get(index)` in Java?",
      options: [
        "`ArrayList`: O(1), `LinkedList`: O(n)",
        "`ArrayList`: O(n), `LinkedList`: O(1)",
        "Both are O(1)",
        "Both are O(log n)"
      ],
      correctIndex: 0,
      explanation:
        "`ArrayList` is backed by a contiguous array enabling O(1) random access, whereas `LinkedList` must traverse nodes linearly."
    },
    {
      id: "java-8",
      category: "java",
      question: "How does `try-with-resources` in Java (`try (var br = new BufferedReader(...))`) prevent resource leaks?",
      options: [
        "Automatically invokes `close()` on resources implementing `AutoCloseable` even if an exception occurs",
        "Moves file handles to a background daemon thread",
        "Disables checked exceptions inside the `try` block",
        "Runs garbage collection immediately after the block exits"
      ],
      correctIndex: 0,
      explanation:
        "Any `AutoCloseable` resource declared in `try (...)` is deterministically closed in reverse order when leaving the block."
    },
    {
      id: "java-9",
      category: "java",
      question: "In Java 8+ Streams, what happens if you create a `Stream` with `.filter()` and `.map()` without a terminal operation like `.collect()` or `.forEach()`?",
      options: [
        "Nothing executes because intermediate stream operations are lazy",
        "The stream executes immediately on a ForkJoinPool",
        "A `NullPointerException` is thrown at runtime",
        "Results are automatically buffered into a `List`"
      ],
      correctIndex: 0,
      explanation:
        "Java Streams are lazily evaluated: intermediate operations only build a pipeline until a terminal operation triggers execution."
    },
    {
      id: "java-10",
      category: "java",
      question: "Why is `ConcurrentHashMap` preferred over `Hashtable` for multi-threaded Java applications?",
      options: [
        "`ConcurrentHashMap` uses fine-grained bucket/CAS locking and lock-free reads instead of locking the whole map",
        "`Hashtable` does not allow string keys",
        "`ConcurrentHashMap` persists entries automatically to disk",
        "`Hashtable` throws exceptions whenever two threads read simultaneously"
      ],
      correctIndex: 0,
      explanation:
        "`Hashtable` synchronizes every method on the entire map, creating severe contention; `ConcurrentHashMap` scales across threads."
    },

    /* ======================================================================
       6. SOFTWARE ENGINEERING & GIT (12 Questions)
       ====================================================================== */
    {
      id: "se-1",
      category: "software-eng",
      question: "Which Git command uses binary search across commit history to identify the exact commit that introduced a bug?",
      options: ["`git bisect`", "`git blame`", "`git reflog`", "`git cherry-pick`"],
      correctIndex: 0,
      explanation:
        "`git bisect` performs binary search between a known good commit and bad commit to pinpoint the regression."
    },
    {
      id: "se-2",
      category: "software-eng",
      question: "Why should you avoid running `git rebase` on a branch already pushed and shared with teammates?",
      options: [
        "Rebase rewrites commit hashes, causing divergent histories for collaborators",
        "Rebase deletes all untracked files in the working tree",
        "Rebase converts binary assets into empty blobs",
        "Rebase disables fast-forward merges permanently"
      ],
      correctIndex: 0,
      explanation:
        "Rebasing generates new commit SHAs; rewriting shared history forces teammates into conflicting merges."
    },
    {
      id: "se-3",
      category: "software-eng",
      question: "Which set of HTTP methods are defined as idempotent by the HTTP specification?",
      options: [
        "`GET`, `PUT`, `DELETE`, `HEAD`",
        "`POST`, `PUT`, `PATCH`",
        "`POST`, `GET`, `DELETE`",
        "`CONNECT`, `POST`, `PATCH`"
      ],
      correctIndex: 0,
      explanation:
        "Repeating `GET`, `HEAD`, `PUT`, or `DELETE` leaves server state identical to a single request, unlike `POST`."
    },
    {
      id: "se-4",
      category: "software-eng",
      question: "Which HTTP status code is most appropriate when a client sends valid JSON syntax that fails domain validation rules?",
      options: [
        "`422 Unprocessable Content` (or `400 Bad Request`)",
        "`401 Unauthorized`",
        "`409 Conflict`",
        "`502 Bad Gateway`"
      ],
      correctIndex: 0,
      explanation:
        "`422` indicates well-formed syntax that failed semantic/domain validation."
    },
    {
      id: "se-5",
      category: "software-eng",
      question: "According to the CAP Theorem, during a network partition (`P`) in a distributed datastore, what trade-off must a system make?",
      options: [
        "Choose between Consistency (`C`) and Availability (`A`)",
        "Choose between Durability (`D`) and Latency (`L`)",
        "Guarantee both Consistency and Availability simultaneously",
        "Drop encryption to preserve throughput"
      ],
      correctIndex: 0,
      explanation:
        "During a partition, a distributed datastore chooses either linearizable consistency (CP) or high availability (AP)."
    },
    {
      id: "se-6",
      category: "software-eng",
      question: "What does the Linux command `chmod 750 deploy.sh` set for owner, group, and others?",
      options: [
        "Owner: `rwx`, Group: `r-x`, Others: `---`",
        "Owner: `rwx`, Group: `rw-`, Others: `r--`",
        "Owner: `rw-`, Group: `r-x`, Others: `---`",
        "Owner: `rwx`, Group: `rwx`, Others: `r-x`"
      ],
      correctIndex: 0,
      explanation:
        "Octal permissions add `4` (read) + `2` (write) + `1` (execute): `7`=`rwx`, `5`=`r-x`, `0`=`---`."
    },
    {
      id: "se-7",
      category: "software-eng",
      question: "What is the key difference between `SIGTERM` (15) and `SIGKILL` (9) in Linux process management?",
      options: [
        "`SIGTERM` can be caught for graceful shutdown; `SIGKILL` terminates immediately and cannot be trapped",
        "`SIGKILL` allows database connections to flush buffers before exiting",
        "`SIGTERM` restarts the process automatically under `systemd`",
        "Both signals behave identically in all POSIX kernels"
      ],
      correctIndex: 0,
      explanation:
        "Applications trap `SIGTERM` for graceful cleanup, whereas `SIGKILL` is enforced immediately by the kernel."
    },
    {
      id: "se-8",
      category: "software-eng",
      question: "In the Testing Pyramid, why should unit tests outnumber end-to-end (E2E) browser tests?",
      options: [
        "Unit tests execute in milliseconds, isolate regressions deterministically, and cost less to maintain",
        "E2E tests cannot verify user interface workflows",
        "Unit tests automatically replace integration and contract tests",
        "E2E tests do not require assertions"
      ],
      correctIndex: 0,
      explanation:
        "Unit tests deliver fast deterministic feedback; E2E tests are reserved for critical user flows."
    },
    {
      id: "se-9",
      category: "software-eng",
      question: "What does `git reset --soft HEAD~1` do compared to `git reset --hard HEAD~1`?",
      options: [
        "`--soft` moves `HEAD` back one commit while keeping changes staged; `--hard` discards them",
        "`--soft` deletes uncommitted files; `--hard` pushes to origin",
        "`--soft` creates a revert commit; `--hard` creates a new branch",
        "They are identical unless merge conflicts exist"
      ],
      correctIndex: 0,
      explanation:
        "`--soft` uncommits while preserving staged changes; `--hard` resets both index and working tree."
    },
    {
      id: "se-10",
      category: "software-eng",
      question: "In System Design, what is the 'Cache-Aside' (Lazy Loading) pattern?",
      options: [
        "App checks cache first; on miss, reads DB, populates cache, and returns data",
        "Database triggers automatically push every write to CDN edge nodes",
        "All writes go only to cache and are never persisted to disk",
        "Load balancers cache TCP sockets across client sessions"
      ],
      correctIndex: 0,
      explanation:
        "In Cache-Aside, the application reads/populates cache on demand and sets TTLs or invalidates on writes."
    },
    {
      id: "se-11",
      category: "software-eng",
      question: "Which SOLID principle states that high-level modules should depend on abstractions rather than concrete implementations?",
      options: [
        "Dependency Inversion Principle (DIP)",
        "Single Responsibility Principle (SRP)",
        "Liskov Substitution Principle (LSP)",
        "Open/Closed Principle (OCP)"
      ],
      correctIndex: 0,
      explanation:
        "Dependency Inversion decouples business logic from concrete infrastructure via interfaces."
    },
    {
      id: "se-12",
      category: "software-eng",
      question: "Which Linux command pipeline finds all `.log` files modified in the last 24 hours and searches for `ERROR`?",
      options: [
        "`find . -name '*.log' -mtime -1 -exec grep 'ERROR' {} +`",
        "`ls -la *.log | grep -v ERROR`",
        "`ps aux | grep '*.log'`",
        "`chmod -R ERROR *.log`"
      ],
      correctIndex: 0,
      explanation:
        "`find` matches `.log` files with `-mtime -1` and passes them to `grep`."
    },

    /* ======================================================================
       7. CS CORE — OS, DBMS & NETWORKS (10 Questions)
       ====================================================================== */
    {
      id: "cs-1",
      category: "cs-core",
      question: "Which of the following is NOT one of the four Coffman conditions required for a deadlock in an OS?",
      options: ["Preemption allowed", "Mutual exclusion", "Hold and wait", "Circular wait"],
      correctIndex: 0,
      explanation:
        "Deadlock requires **No preemption**, Mutual exclusion, Hold and wait, and Circular wait simultaneously."
    },
    {
      id: "cs-2",
      category: "cs-core",
      question: "What happens during a Translation Lookaside Buffer (TLB) miss in virtual memory systems?",
      options: [
        "The MMU walks the page table in memory (or OS handles it) to translate virtual to physical address",
        "The CPU immediately triggers a segmentation fault and terminates the process",
        "All dirty cache lines are flushed to disk",
        "The process switches permanently from user mode to real mode"
      ],
      correctIndex: 0,
      explanation:
        "A TLB miss requires a page table lookup in main memory; a page fault only happens if the page isn't in RAM."
    },
    {
      id: "cs-3",
      category: "cs-core",
      question: "In database systems, what does the 'I' (Isolation) property in ACID guarantee?",
      options: [
        "Concurrent transactions execute without interfering with each other's intermediate state",
        "Committed data survives power loss via write-ahead logs",
        "Every foreign key constraint remains valid after a query",
        "Transactions cannot read from read-only replicas"
      ],
      correctIndex: 0,
      explanation:
        "Isolation prevents concurrent transactions from exposing inconsistent intermediate mutations."
    },
    {
      id: "cs-4",
      category: "cs-core",
      question: "Why do relational databases like PostgreSQL and MySQL InnoDB primarily use B+ Trees for indexes?",
      options: [
        "High fan-out minimizes disk I/O depth and linked leaf nodes optimize range queries",
        "B+ Trees offer O(1) worst-case hash lookups without collisions",
        "B+ Trees store full table rows inside internal nodes",
        "B+ Trees never require rebalancing on inserts"
      ],
      correctIndex: 0,
      explanation:
        "B+ Trees keep internal nodes compact for high branching factor and link leaves sequentially for fast range scans."
    },
    {
      id: "cs-5",
      category: "cs-core",
      question: "Which steps constitute the TCP 3-way handshake to establish a connection?",
      options: [
        "`SYN` → `SYN-ACK` → `ACK`",
        "`SYN` → `ACK` → `FIN`",
        "`HELLO` → `SYN` → `ACK`",
        "`ACK` → `SYN-ACK` → `RST`"
      ],
      correctIndex: 0,
      explanation:
        "Client sends `SYN`, server replies `SYN-ACK`, and client confirms with `ACK`."
    },
    {
      id: "cs-6",
      category: "cs-core",
      question: "What is the key difference between a process and a thread in modern operating systems?",
      options: [
        "Processes have isolated virtual address spaces; threads within a process share heap and code memory",
        "Threads cannot execute on separate CPU cores",
        "Processes do not have their own program counter or stack",
        "Context switching between processes is faster than between threads"
      ],
      correctIndex: 0,
      explanation:
        "Threads share the parent process's address space and heap while keeping independent stacks and registers."
    },
    {
      id: "cs-7",
      category: "cs-core",
      question: "In database normalization, what does Third Normal Form (3NF) eliminate?",
      options: [
        "Transitive functional dependencies of non-key attributes on the primary key",
        "All foreign key relationships between tables",
        "Duplicate rows in join queries",
        "Composite primary keys"
      ],
      correctIndex: 0,
      explanation:
        "3NF requires 2NF plus no transitive dependencies between non-prime attributes."
    },
    {
      id: "cs-8",
      category: "cs-core",
      question: "Which CPU scheduling algorithm minimizes average waiting time for known burst times, though it can cause starvation?",
      options: [
        "Shortest Job First (SJF)",
        "Round Robin (RR)",
        "First-Come, First-Served (FCFS)",
        "Random Scheduling"
      ],
      correctIndex: 0,
      explanation:
        "SJF minimizes average waiting time, though long jobs may starve if short jobs continually arrive."
    },
    {
      id: "cs-9",
      category: "cs-core",
      question: "At which OSI layer do routers forward IP packets across different subnets?",
      options: [
        "Layer 3 — Network Layer",
        "Layer 2 — Data Link Layer",
        "Layer 4 — Transport Layer",
        "Layer 7 — Application Layer"
      ],
      correctIndex: 0,
      explanation:
        "Routers operate at Layer 3 (IP routing), whereas Ethernet switches operate primarily at Layer 2."
    },
    {
      id: "cs-10",
      category: "cs-core",
      question: "What is the difference between `INNER JOIN` and `LEFT JOIN` in SQL?",
      options: [
        "`INNER JOIN` returns only matching rows; `LEFT JOIN` returns all left-table rows with `NULL` where no right match exists",
        "`LEFT JOIN` returns only unmatched rows from both tables",
        "`INNER JOIN` automatically removes duplicate rows without `DISTINCT`",
        "`LEFT JOIN` requires a foreign key constraint to execute"
      ],
      correctIndex: 0,
      explanation:
        "`LEFT JOIN` preserves every row from the left table even when no matching row exists in the right table."
    }
  ];

  /* ========================================================================
     Dynamic Bank API (Built-in + Custom Uploaded Domains & Questions)
     ======================================================================== */

  function getAllQuestions() {
    const custom =
      global.QuizStorage && typeof global.QuizStorage.getCustomQuestions === "function"
        ? global.QuizStorage.getCustomQuestions()
        : [];
    const builtIn = DEFAULT_QUESTIONS.map((q) => ({ ...q, isCustom: false }));
    return [...custom, ...builtIn];
  }

  function getCategories() {
    const result = BUILTIN_CATEGORIES.map((c) => ({ ...c, isCustomDomain: false }));
    const seen = new Set(result.map((c) => c.id));

    const customDomains =
      global.QuizStorage && typeof global.QuizStorage.getCustomDomains === "function"
        ? global.QuizStorage.getCustomDomains()
        : [];

    for (const dom of customDomains) {
      if (dom && dom.id && !seen.has(dom.id)) {
        seen.add(dom.id);
        result.push({ ...dom, isCustomDomain: true });
      }
    }

    // Also auto-discover any category present in custom questions even if domain metadata wasn't registered
    const customQuestions =
      global.QuizStorage && typeof global.QuizStorage.getCustomQuestions === "function"
        ? global.QuizStorage.getCustomQuestions()
        : [];

    for (const q of customQuestions) {
      if (q.category && !seen.has(q.category)) {
        seen.add(q.category);
        const title =
          global.QuizStorage && typeof global.QuizStorage.formatDomainTitle === "function"
            ? global.QuizStorage.formatDomainTitle(q.category)
            : q.category;
        result.push({
          id: q.category,
          name: title,
          shortName: title.slice(0, 14),
          icon: title.slice(0, 3).toUpperCase(),
          description: `Uploaded custom question set for ${title}.`,
          topics: [title, "Uploaded Set"],
          isCustomDomain: true
        });
      }
    }

    return result;
  }

  function getCategoryMeta(categoryId) {
    if (categoryId === "all") {
      return {
        id: "all",
        name: "Full-Stack Mixed Challenge",
        shortName: "Mixed",
        icon: "ALL",
        description: "Randomized cross-domain assessment across all available topics.",
        topics: ["Python", "DSA", "HTML/CSS", "JS", "Java"]
      };
    }
    return getCategories().find((c) => c.id === categoryId) || null;
  }

  function getQuestionsByCategory(categoryId) {
    const all = getAllQuestions();
    if (!categoryId || categoryId === "all") return all;
    return all.filter((q) => q.category === categoryId);
  }

  function getCategoryCounts(categoryId) {
    const builtInCount = DEFAULT_QUESTIONS.filter((q) =>
      categoryId === "all" ? true : q.category === categoryId
    ).length;
    const customList =
      global.QuizStorage && typeof global.QuizStorage.getCustomQuestions === "function"
        ? global.QuizStorage.getCustomQuestions()
        : [];
    const customCount = customList.filter((q) =>
      categoryId === "all" ? true : q.category === categoryId
    ).length;
    return {
      builtIn: builtInCount,
      custom: customCount,
      total: builtInCount + customCount
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatText(rawText) {
    if (!rawText) return "";
    const escaped = escapeHtml(rawText);

    const withBlocks = escaped.replace(
      /```(?:\w+)?\n?([\s\S]*?)```/g,
      (_, code) => `<pre class="code-block"><code>${code.trim()}</code></pre>`
    );

    return withBlocks.replace(/`([^`\n]+)`/g, (_, code) => `<code class="inline-code">${code}</code>`);
  }

  function formatDate(isoString) {
    if (!isoString) return "—";
    try {
      const date = new Date(isoString);
      return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_) {
      return isoString;
    }
  }

  global.QuizBank = {
    CATEGORIES: BUILTIN_CATEGORIES,
    DEFAULT_QUESTIONS,
    getCategories,
    getCategoryMeta,
    getAllQuestions,
    getQuestionsByCategory,
    getCategoryCounts,
    escapeHtml,
    formatText,
    formatDate
  };
})(window);
