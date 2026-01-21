"use client";

import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "fire-jp-inputs-v1";

const defaultInputs = {
  monthlyIncome: 420000,
  monthlyExpenses: 250000,
  currentAssets: 3500000,
  expectedReturn: 5,
  withdrawalRate: 4,
  inflation: 2,
  city: "Tokyo",
  riskProfile: "balanced",
};

type Inputs = typeof defaultInputs;

type Results = {
  savingsRate: number;
  annualExpenses: number;
  annualSavings: number;
  targetNumber: number;
  yearsFromZero: number | null;
  yearsWithAssets: number | null;
};

const formatYen = (value: number) =>
  new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(value);

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const solveYears = (
  currentAssets: number,
  annualSavings: number,
  annualReturn: number,
  target: number
) => {
  if (target <= currentAssets) {
    return 0;
  }
  if (annualSavings <= 0) {
    return null;
  }
  if (annualReturn <= 0) {
    return Math.ceil((target - currentAssets) / annualSavings);
  }

  let low = 0;
  let high = 80;
  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    const growth = Math.pow(1 + annualReturn, mid);
    const futureValue =
      currentAssets * growth +
      (annualSavings * (growth - 1)) / annualReturn;
    if (futureValue >= target) {
      high = mid;
    } else {
      low = mid;
    }
  }
  return Math.round(high * 10) / 10;
};

export default function HomePage() {
  const [inputs, setInputs] = useState<Inputs>(defaultInputs);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Partial<Inputs>;
        setInputs((prev) => ({ ...prev, ...parsed }));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
  }, [inputs]);

  const results = useMemo<Results>(() => {
    const monthlyIncome = clamp(inputs.monthlyIncome, 0, 9_999_999);
    const monthlyExpenses = clamp(inputs.monthlyExpenses, 0, 9_999_999);
    const currentAssets = clamp(inputs.currentAssets, 0, 999_999_999);
    const expectedReturn = clamp(inputs.expectedReturn, 0, 15) / 100;
    const withdrawalRate = clamp(inputs.withdrawalRate, 1, 8) / 100;

    const annualExpenses = monthlyExpenses * 12;
    const annualSavings = (monthlyIncome - monthlyExpenses) * 12;
    const savingsRate =
      monthlyIncome > 0 ? (monthlyIncome - monthlyExpenses) / monthlyIncome : 0;
    const targetNumber = annualExpenses / withdrawalRate;

    const savingsRatio = clamp(savingsRate, 0.0001, 0.9999);
    const yearsFromZero =
      savingsRate > 0
        ? Math.round(
            (Math.log(1 + ((1 - savingsRatio) / savingsRatio) * (expectedReturn / withdrawalRate)) /
              Math.log(1 + expectedReturn)) *
              10
          ) / 10
        : null;

    const yearsWithAssets = solveYears(
      currentAssets,
      annualSavings,
      expectedReturn,
      targetNumber
    );

    return {
      savingsRate,
      annualExpenses,
      annualSavings,
      targetNumber,
      yearsFromZero,
      yearsWithAssets,
    };
  }, [inputs]);

  const tips = useMemo(() => {
    const baseTips = [
      "Tận dụng NISA để miễn thuế cho phần lợi nhuận đầu tư dài hạn.",
      "iDeCo phù hợp nếu bạn muốn giảm thuế thu nhập và kỷ luật đầu tư đến tuổi nghỉ hưu.",
      "Giữ quỹ khẩn cấp 3-6 tháng chi phí sống bằng JPY để tránh rủi ro tỷ giá.",
    ];

    if (inputs.city === "Tokyo") {
      baseTips.push("Tokyo có chi phí thuê nhà cao, cân nhắc share house để giảm burn rate.");
    }
    if (inputs.riskProfile === "aggressive") {
      baseTips.push("Danh mục tăng trưởng cần theo dõi drawdown và kỷ luật tái cân bằng.");
    }
    if (results.savingsRate < 0.2) {
      baseTips.push("Tăng tỷ lệ tiết kiệm bằng cách khóa ngân sách ăn uống và subscription.");
    }

    return baseTips;
  }, [inputs.city, inputs.riskProfile, results.savingsRate]);

  const handleChange = (name: keyof Inputs) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = event.target.value;
      setInputs((prev) => ({
        ...prev,
        [name]: typeof prev[name] === "number" ? Number(value) : value,
      }));
    };

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">FIRE Retro Lab ・ Japan Edition</p>
          <h1>Tự do tài chính kiểu Nhật – mô phỏng nhanh</h1>
          <p className="hero-desc">
            Nhập thu nhập, chi phí và tỷ lệ đầu tư để biết bạn cần bao lâu để đạt
            điểm tự do tài chính. Dữ liệu được lưu ngay trên trình duyệt.
          </p>
        </div>
        <div className="hero-card">
          <div>
            <span className="label">Savings rate</span>
            <h2>{Math.round(results.savingsRate * 100)}%</h2>
          </div>
          <div>
            <span className="label">Target FIRE</span>
            <h2>{formatYen(results.targetNumber)}</h2>
          </div>
        </div>
      </header>

      <main className="grid">
        <section className="panel">
          <h3>Thông tin đầu vào</h3>
          <div className="form-grid">
            <label>
              Thu nhập/tháng (JPY)
              <input
                type="number"
                min={0}
                value={inputs.monthlyIncome}
                onChange={handleChange("monthlyIncome")}
              />
            </label>
            <label>
              Chi phí/tháng (JPY)
              <input
                type="number"
                min={0}
                value={inputs.monthlyExpenses}
                onChange={handleChange("monthlyExpenses")}
              />
            </label>
            <label>
              Tài sản hiện có (JPY)
              <input
                type="number"
                min={0}
                value={inputs.currentAssets}
                onChange={handleChange("currentAssets")}
              />
            </label>
            <label>
              Lợi suất đầu tư kỳ vọng (%/năm)
              <input
                type="number"
                min={0}
                max={15}
                step={0.1}
                value={inputs.expectedReturn}
                onChange={handleChange("expectedReturn")}
              />
            </label>
            <label>
              Quy tắc rút tiền (%/năm)
              <input
                type="number"
                min={2}
                max={8}
                step={0.1}
                value={inputs.withdrawalRate}
                onChange={handleChange("withdrawalRate")}
              />
            </label>
            <label>
              Lạm phát giả định (%/năm)
              <input
                type="number"
                min={0}
                max={6}
                step={0.1}
                value={inputs.inflation}
                onChange={handleChange("inflation")}
              />
            </label>
            <label>
              Thành phố sống
              <select value={inputs.city} onChange={handleChange("city")}
              >
                <option value="Tokyo">Tokyo</option>
                <option value="Osaka">Osaka</option>
                <option value="Nagoya">Nagoya</option>
                <option value="Fukuoka">Fukuoka</option>
                <option value="Sapporo">Sapporo</option>
              </select>
            </label>
            <label>
              Khẩu vị rủi ro
              <select
                value={inputs.riskProfile}
                onChange={handleChange("riskProfile")}
              >
                <option value="conservative">Thận trọng</option>
                <option value="balanced">Cân bằng</option>
                <option value="aggressive">Tăng trưởng</option>
              </select>
            </label>
          </div>
          <p className="footnote">
            Lưu ý: Đây là mô phỏng sơ bộ, không phải lời khuyên đầu tư.
          </p>
        </section>

        <section className="panel">
          <h3>Kết quả mô phỏng</h3>
          <div className="result-cards">
            <div className="result-card">
              <span className="label">Chi phí/năm</span>
              <strong>{formatYen(results.annualExpenses)}</strong>
            </div>
            <div className="result-card">
              <span className="label">Tiết kiệm/năm</span>
              <strong>{formatYen(results.annualSavings)}</strong>
            </div>
            <div className="result-card">
              <span className="label">Tài sản mục tiêu</span>
              <strong>{formatYen(results.targetNumber)}</strong>
            </div>
          </div>

          <div className="result-highlight">
            <h4>Thời gian ước tính để FIRE</h4>
            <p>
              {results.yearsWithAssets !== null
                ? `Khoảng ${results.yearsWithAssets} năm nếu giữ kỷ luật.`
                : "Không thể đạt FIRE nếu tiết kiệm âm hoặc bằng 0."}
            </p>
            <p className="muted">
              Công thức gốc (bắt đầu từ 0 tài sản):{" "}
              {results.yearsFromZero !== null
                ? `${results.yearsFromZero} năm.`
                : "N/A."}
            </p>
          </div>
        </section>

        <section className="panel">
          <h3>Gợi ý tối ưu tại Nhật</h3>
          <ul className="tips">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <div className="retro-divider" />
          <p className="muted">
            Mẹo nhanh: so sánh phí quản lý quỹ (expense ratio) vì thị trường Nhật
            có nhiều ETF toàn cầu phí thấp.
          </p>
        </section>

        <section className="panel">
          <h3>Chế độ retro</h3>
          <div className="retro-stack">
            <div>
              <span className="label">Mục tiêu tuần này</span>
              <h4>Giảm 10% chi phí tiện ích</h4>
              <p className="muted">
                Thử đặt mức giới hạn cho điện/nước/di động trên bảng tiêu dùng.
              </p>
            </div>
            <div>
              <span className="label">Năng lượng FIRE</span>
              <div className="meter">
                <span style={{ width: `${Math.min(results.savingsRate * 100, 100)}%` }} />
              </div>
              <p className="muted">Càng cao càng gần tự do tài chính.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <p>Made for Japanese market travelers ・ Data saved locally</p>
      </footer>
    </div>
  );
}
