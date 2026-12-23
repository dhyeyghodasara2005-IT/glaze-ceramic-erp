import { InputNumber, type InputNumberProps } from 'antd'

/**
 * A number field as wide as its column, 0 or more, with the number keyboard on phones.
 * `whole` is for counts (tiles, boxes): no decimals.
 */
export default function NumberInput({ whole, ...props }: InputNumberProps<number> & { whole?: boolean }) {
  return (
    <InputNumber<number> min={0} precision={whole ? 0 : undefined} inputMode={whole ? 'numeric' : 'decimal'}
      style={{ width: '100%' }} {...props} />
  )
}
