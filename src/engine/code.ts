import { shuffle, type Rng } from '../lib/rng'

export type Language = 'python' | 'javascript' | 'c' | 'java' | 'sql'
export type CodeLevel = 'easy' | 'medium' | 'hard'

export const LANGUAGES: { id: Language; label: string; color: string }[] = [
  { id: 'python', label: 'Python', color: '#facc15' },
  { id: 'javascript', label: 'JavaScript', color: '#fde047' },
  { id: 'c', label: 'C', color: '#60a5fa' },
  { id: 'java', label: 'Java', color: '#fb923c' },
  { id: 'sql', label: 'SQL', color: '#34d399' },
]

export const CODE_LEVELS: CodeLevel[] = ['easy', 'medium', 'hard']

export interface Snippet {
  lang: Language
  level: CodeLevel
  title: string
  code: string
}

const S = (lang: Language, level: CodeLevel, title: string, code: string): Snippet => ({
  lang,
  level,
  title,
  code: code.replace(/^\n/, '').replace(/\n$/, ''),
})

export const SNIPPETS: Snippet[] = [
  // ---- Python ----
  S('python', 'easy', 'Greeting', `
def greet(name):
  return "Hello, " + name`),
  S('python', 'easy', 'Squares', `
squares = [n * n for n in range(10)]
print(squares)`),
  S('python', 'medium', 'Fibonacci', `
def fib(n):
  a, b = 0, 1
  for _ in range(n):
    a, b = b, a + b
  return a`),
  S('python', 'medium', 'Word count', `
counts = {}
for w in text.split():
  counts[w] = counts.get(w, 0) + 1`),
  S('python', 'hard', 'Decorator', `
def timed(fn):
  def wrap(*args, **kw):
    start = time.perf_counter()
    out = fn(*args, **kw)
    print(f"{fn.__name__}: {time.perf_counter() - start:.3f}s")
    return out
  return wrap`),
  // ---- JavaScript ----
  S('javascript', 'easy', 'Arrow add', `
const add = (a, b) => a + b;
console.log(add(2, 3));`),
  S('javascript', 'easy', 'Filter evens', `
const evens = nums.filter((n) => n % 2 === 0);`),
  S('javascript', 'medium', 'Debounce', `
function debounce(fn, ms) {
  let id;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), ms);
  };
}`),
  S('javascript', 'medium', 'Fetch JSON', `
async function load(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}`),
  S('javascript', 'hard', 'Group by', `
const groupBy = (xs, key) =>
  xs.reduce((acc, x) => {
    (acc[x[key]] ||= []).push(x);
    return acc;
  }, {});`),
  // ---- C ----
  S('c', 'easy', 'Hello', `
#include <stdio.h>
int main(void) {
  printf("Hi!\\n");
  return 0;
}`),
  S('c', 'easy', 'Sum', `
int sum(int a, int b) {
  return a + b;
}`),
  S('c', 'medium', 'Array sum', `
int total = 0;
for (int i = 0; i < n; i++) {
  total += arr[i];
}`),
  S('c', 'medium', 'Swap', `
void swap(int *a, int *b) {
  int t = *a;
  *a = *b;
  *b = t;
}`),
  S('c', 'hard', 'Linked list push', `
Node *push(Node *head, int v) {
  Node *n = malloc(sizeof(Node));
  if (!n) return head;
  n->val = v;
  n->next = head;
  return n;
}`),
  // ---- Java ----
  S('java', 'easy', 'Main', `
public class App {
  public static void main(String[] args) {
    System.out.println("Hi");
  }
}`),
  S('java', 'easy', 'Max', `
static int max(int a, int b) {
  return a > b ? a : b;
}`),
  S('java', 'medium', 'List loop', `
List<String> names = new ArrayList<>();
for (String s : names) {
  System.out.println(s.toUpperCase());
}`),
  S('java', 'medium', 'Try catch', `
try {
  int x = Integer.parseInt(input);
} catch (NumberFormatException e) {
  System.err.println("bad: " + e.getMessage());
}`),
  S('java', 'hard', 'Stream', `
Map<String, Long> freq = words.stream()
  .filter(w -> !w.isEmpty())
  .collect(Collectors.groupingBy(w -> w, Collectors.counting()));`),
  // ---- SQL ----
  S('sql', 'easy', 'Select', `
SELECT name, age
FROM users
WHERE age >= 18;`),
  S('sql', 'easy', 'Insert', `
INSERT INTO books (title, year)
VALUES ('Dune', 1965);`),
  S('sql', 'medium', 'Join', `
SELECT o.id, c.name
FROM orders o
JOIN customers c ON c.id = o.customer_id
ORDER BY o.id DESC;`),
  S('sql', 'medium', 'Group', `
SELECT dept, COUNT(*) AS n
FROM staff
GROUP BY dept
HAVING COUNT(*) > 3;`),
  S('sql', 'hard', 'Window', `
SELECT id, amount,
  SUM(amount) OVER (PARTITION BY user_id ORDER BY ts) AS running
FROM payments
WHERE amount <> 0;`),
]

export function snippetsFor(lang: Language, level: CodeLevel): Snippet[] {
  return SNIPPETS.filter((s) => s.lang === lang && s.level === level)
}

/** A run is three challenges; fall back to neighbouring levels if a bucket is short. */
export function pickRun(lang: Language, level: CodeLevel, count = 3, rng: Rng = Math.random): Snippet[] {
  const exact = shuffle(snippetsFor(lang, level), rng)
  if (exact.length >= count) return exact.slice(0, count)
  const rest = shuffle(
    SNIPPETS.filter((s) => s.lang === lang && s.level !== level),
    rng,
  )
  return [...exact, ...rest].slice(0, count)
}
