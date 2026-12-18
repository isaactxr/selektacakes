declare module '*.cjs' {
  const value: Record<string, (...args: any[]) => any>
  export default value
}
