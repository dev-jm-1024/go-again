import { useFold } from '../hooks/useFold'

interface Props {
  title: string
  count: number
  leaving: boolean
  entering: boolean
}

/** 목록 묶음의 제목. 예: "태평역 근처 2곳", "식당 3곳" */
export function ListGroupTitle({ title, count, leaving, entering }: Props) {
  const ref = useFold<HTMLHeadingElement>({ leaving, entering })
  return (
    <h2 ref={ref} className="list-group">
      {title} <span className="list-group-count">{count}곳</span>
    </h2>
  )
}
