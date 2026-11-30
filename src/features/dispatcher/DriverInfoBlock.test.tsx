import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DriverInfoBlock } from './DriverInfoBlock';

describe('DriverInfoBlock (UC-DIS-14, GB-43)', () => {
  it('chưa hỏi tài xế thì không hiện gì', () => {
    const { container } = render(<DriverInfoBlock note={null} reply="x" evidenceUrls={['https://x/a.jpg']} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('đã hỏi nhưng tài xế chưa trả lời', () => {
    render(<DriverInfoBlock note="Vì sao hàng trầy?" reply={null} evidenceUrls={null} />);
    expect(screen.getByText('Vì sao hàng trầy?')).toBeInTheDocument();
    expect(screen.getByText('chưa trả lời')).toBeInTheDocument();
    expect(screen.getByText('Đã hỏi tài xế:')).toBeInTheDocument();
  });

  it('tài xế đã giải trình kèm ảnh đối chứng', () => {
    render(<DriverInfoBlock note="Vì sao hàng trầy?" reply="Hàng trầy từ trước" evidenceUrls={['https://x/e1.jpg', 'https://x/e2.jpg']} askedLabel="Dispatcher hỏi tài xế" />);
    expect(screen.getByText('Dispatcher hỏi tài xế:')).toBeInTheDocument();
    expect(screen.getByText('Hàng trầy từ trước')).toBeInTheDocument();
    expect(screen.queryByText('chưa trả lời')).not.toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });
});
