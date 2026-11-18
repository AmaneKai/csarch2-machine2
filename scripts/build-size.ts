import { readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'

const directory = 'dist/assets'
const rows = readdirSync(directory)
  .map((name) => {
    const bytes = readFileSync(`${directory}/${name}`)
    return { name, size: statSync(`${directory}/${name}`).size, gzip: gzipSync(bytes).length }
  })
  .sort((a, b) => b.size - a.size)

const kilobytes = (value: number): string => `${(value / 1024).toFixed(1)} kB`
for (const row of rows) {
  console.log(
    `${row.name.padEnd(48)} ${kilobytes(row.size).padStart(10)}  gzip ${kilobytes(row.gzip).padStart(9)}`,
  )
}
const total = rows.reduce((sum, row) => sum + row.size, 0)
const totalGzip = rows.reduce((sum, row) => sum + row.gzip, 0)
console.log(`\nTotal: ${kilobytes(total)}  gzip ${kilobytes(totalGzip)}  (${rows.length} files)`)
