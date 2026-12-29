import { cn } from '@/lib/utils'

function Table({ className, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <table
      className={cn(
        'w-full border-collapse text-xs',
        className,
      )}
      {...props}
    />
  )
}

interface FixedTableProps extends React.HTMLAttributes<HTMLTableElement> {
  /** Column widths in px; on a wider screen they grow in proportion. */
  widths: number[]
}

/** For tables with inputs: columns keep their widths whatever is typed or calculated in the cells. */
function FixedTable({ widths, className, style, children, ...props }: FixedTableProps) {
  return (
    <Table
      className={cn('table-fixed [&_td]:wrap-break-word', className)}
      style={{ minWidth: widths.reduce((sum, width) => sum + width, 0), ...style }}
      {...props}
    >
      <colgroup>
        {widths.map((width, index) => (
          <col key={index} style={{ width }} />
        ))}
      </colgroup>
      {children}
    </Table>
  )
}

function TableHeader({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn(className)} {...props} />
}

function TableBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn(className)} {...props} />
}

function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors', className)} {...props} />
}

function TableHead({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'border-b-2 border-ca-border bg-ca-silver-light px-[15px] py-2.5 text-left font-semibold text-ca-heading',
        className,
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn(
        'border-t border-ca-border bg-ca-silver-light px-[15px] py-2.5 align-middle text-sm text-ca-text',
        className,
      )}
      {...props}
    />
  )
}

export { Table, FixedTable, TableHeader, TableBody, TableRow, TableHead, TableCell }
