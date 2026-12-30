import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildFdeJdSummary } from '../src/modules/fde/utils/fde-jd-summary.util'

const CLOSED = {
  en: {
    jdRole:
      'A software engineer who works closely with the people using the product, linking the tools they already have and turning a manual process into a small web application that can be run and maintained.',
    jdSummary: {
      r1: 'Read data from existing systems without changing it.',
      r2: 'Send updates back to other tools safely, with checks before anything is saved there.',
      r3: 'Design forms and flows that take in requests and follow each one through its stages.',
      r4: 'Build a web screen where people can see status and act on it.',
      r5: 'Turn the first solution into a pattern that other teams can reuse.',
      r6: 'Deliver through reviewed pull requests, with tests, operating guides and simple cloud hosting.',
    },
    jdPurpose:
      'Practise answering the interview for each role requirement: say the short answer first, then open the explanation.',
  },
  vi: {
    jdRole:
      'Kỹ sư phần mềm làm sát với người dùng sản phẩm, nối các công cụ họ đang có và biến một quy trình thủ công thành ứng dụng web nhỏ, vận hành và bảo trì được.',
    jdSummary: {
      r1: 'Đọc dữ liệu từ hệ thống sẵn có mà không sửa đổi.',
      r2: 'Gửi cập nhật ngược sang công cụ khác một cách an toàn, có kiểm tra trước khi lưu.',
      r3: 'Thiết kế biểu mẫu và luồng xử lý để nhận yêu cầu, theo dõi từng yêu cầu qua các giai đoạn.',
      r4: 'Xây màn hình web để người dùng xem tình trạng và xử lý công việc.',
      r5: 'Biến giải pháp đầu tiên thành khuôn mẫu để nhóm khác dùng lại.',
      r6: 'Giao mã qua pull request được review, kèm test, tài liệu vận hành và hạ tầng đám mây đơn giản.',
    },
    jdPurpose:
      'Luyện trả lời phỏng vấn theo từng yêu cầu của vị trí: nói câu trả lời ngắn trước, rồi mở phần giải thích.',
  },
} as const

const KEYS = [
  'fde.jdRole',
  'fde.jdSummary.r1',
  'fde.jdSummary.r2',
  'fde.jdSummary.r3',
  'fde.jdSummary.r4',
  'fde.jdSummary.r5',
  'fde.jdSummary.r6',
  'fde.jdPurpose',
] as const

function fdeSummaryStrings(locale: keyof typeof CLOSED): {
  jdRole: string
  jdSummary: Record<string, string>
  jdPurpose: string
} {
  const path = join(process.cwd(), 'i18n/locales', `${locale}.json`)
  const root = JSON.parse(readFileSync(path, 'utf8')) as {
    fde?: {
      jdRole?: string
      jdSummary?: Record<string, string>
      jdPurpose?: string
    }
  }
  const fde = root.fde ?? {}
  return {
    jdRole: fde.jdRole ?? '',
    jdSummary: fde.jdSummary ?? {},
    jdPurpose: fde.jdPurpose ?? '',
  }
}

describe('FDE generic JD summary', () => {
  it('en.json has the summary strings with exact copy', () => {
    const { jdRole, jdSummary, jdPurpose } = fdeSummaryStrings('en')
    expect({ jdRole, jdSummary, jdPurpose }).toEqual(CLOSED.en)
  })

  it('vi.json has the summary strings with exact copy', () => {
    const { jdRole, jdSummary, jdPurpose } = fdeSummaryStrings('vi')
    expect({ jdRole, jdSummary, jdPurpose }).toEqual(CLOSED.vi)
  })

  it('builds the model from the eight summary keys only, in order', () => {
    const recorded: string[] = []
    const model = buildFdeJdSummary((key) => {
      recorded.push(key)
      return `text of ${key}`
    })
    expect(recorded).toEqual([...KEYS])
    expect(model).toEqual({
      role: { en: 'text of fde.jdRole', vi: 'text of fde.jdRole' },
      requirements: KEYS.slice(1, 7).map((key) => ({
        en: `text of ${key}`,
        vi: `text of ${key}`,
      })),
      purpose: { en: 'text of fde.jdPurpose', vi: 'text of fde.jdPurpose' },
    })
  })
})