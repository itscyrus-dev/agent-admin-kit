import { IconChartBar } from '@tabler/icons-react';
import { useI18n } from '@/i18n';

export function LoginShowcase() {
  const { t } = useI18n();

  return (
    <aside className="relative hidden shrink-0 flex-col justify-between overflow-hidden bg-background p-8 lg:flex lg:w-[58%] xl:w-[60%] xl:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute top-[14%] left-[12%] size-[420px] rounded-full bg-primary/8 blur-3xl dark:bg-primary/14" />
        <div className="absolute right-[10%] bottom-[12%] size-[380px] rounded-full bg-[var(--chart-2)]/16 blur-3xl dark:bg-[var(--chart-2)]/10" />
      </div>

      <div className="relative z-10 flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs"
        >
          <IconChartBar className="size-4" />
        </span>
        <span className="text-lg font-semibold tracking-tight text-foreground">
          {t('brand.name')}
        </span>
      </div>

      <div className="relative z-10 mx-auto my-auto flex w-full max-w-lg flex-col items-center gap-8 text-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 360 280"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-auto w-[280px] xl:w-[320px]"
        >
          {/* Ambient ground shadow */}
          <ellipse
            cx="180"
            cy="228"
            rx="126"
            ry="28"
            fill="var(--primary)"
            fillOpacity="0.1"
          />

          {/* Isometric base deck */}
          <path
            d="M180 124L300 182L180 240L60 182L180 124Z"
            fill="var(--primary)"
            fillOpacity="0.14"
            stroke="var(--primary)"
            strokeOpacity="0.32"
            strokeWidth="1.5"
          />
          <path
            d="M60 182V194L180 252L300 194V182L180 240L60 182Z"
            fill="var(--primary)"
            fillOpacity="0.24"
          />

          {/* Inner platform grid */}
          <path
            d="M180 138L274 182L180 226L86 182L180 138Z"
            fill="var(--card)"
            fillOpacity="0.92"
            stroke="var(--border)"
            strokeWidth="1.25"
          />

          {/* Center circular hub pedestal */}
          <ellipse
            cx="180"
            cy="179"
            rx="38"
            ry="18"
            fill="var(--primary)"
            fillOpacity="0.18"
          />
          <ellipse
            cx="180"
            cy="173"
            rx="34"
            ry="15"
            fill="var(--primary)"
            fillOpacity="0.88"
          />
          <ellipse
            cx="180"
            cy="171"
            rx="24"
            ry="10"
            fill="var(--card)"
            fillOpacity="0.28"
          />

          {/* 3D analytics bars on left */}
          <rect
            x="104"
            y="140"
            width="14"
            height="36"
            rx="4"
            fill="var(--chart-2)"
            fillOpacity="0.85"
          />
          <rect
            x="124"
            y="122"
            width="14"
            height="54"
            rx="4"
            fill="var(--primary)"
            fillOpacity="0.72"
          />
          <rect x="144" y="108" width="14" height="68" rx="4" fill="var(--primary)" />

          {/* Floating central control panel */}
          <g>
            <rect
              x="154"
              y="56"
              width="76"
              height="68"
              rx="12"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="1.5"
            />
            <circle cx="168" cy="70" r="3" fill="var(--primary)" fillOpacity="0.7" />
            <circle cx="178" cy="70" r="3" fill="var(--chart-2)" />
            <circle cx="188" cy="70" r="3" fill="var(--border)" />
            <rect
              x="164"
              y="82"
              width="34"
              height="6"
              rx="3"
              fill="var(--primary)"
              fillOpacity="0.85"
            />
            <rect
              x="164"
              y="94"
              width="52"
              height="5"
              rx="2.5"
              fill="var(--muted-foreground)"
              fillOpacity="0.3"
            />
            <rect
              x="164"
              y="105"
              width="42"
              height="5"
              rx="2.5"
              fill="var(--muted-foreground)"
              fillOpacity="0.22"
            />
          </g>

          {/* Floating right trend card */}
          <g>
            <rect
              x="244"
              y="72"
              width="70"
              height="52"
              rx="11"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="1.5"
            />
            <path
              d="M256 108L269 96L280 102L298 84"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="298" cy="84" r="3.5" fill="var(--primary)" />
            <rect
              x="256"
              y="114"
              width="30"
              height="3.5"
              rx="1.75"
              fill="var(--muted-foreground)"
              fillOpacity="0.28"
            />
          </g>

          {/* Floating left badge / cloud module */}
          <g>
            <rect
              x="64"
              y="80"
              width="62"
              height="42"
              rx="11"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="1.5"
            />
            <circle cx="82" cy="101" r="9" fill="var(--primary)" fillOpacity="0.16" />
            <path
              d="M78.5 101L81 103.5L86 98.5"
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="96"
              y="95"
              width="20"
              height="4"
              rx="2"
              fill="var(--foreground)"
              fillOpacity="0.55"
            />
            <rect
              x="96"
              y="103"
              width="14"
              height="3.5"
              rx="1.75"
              fill="var(--muted-foreground)"
              fillOpacity="0.32"
            />
          </g>

          {/* Right status block on platform */}
          <g>
            <rect
              x="212"
              y="150"
              width="48"
              height="32"
              rx="9"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="1.25"
            />
            <rect
              x="222"
              y="160"
              width="18"
              height="4"
              rx="2"
              fill="var(--primary)"
              fillOpacity="0.7"
            />
            <rect
              x="222"
              y="169"
              width="28"
              height="3.5"
              rx="1.75"
              fill="var(--muted-foreground)"
              fillOpacity="0.3"
            />
          </g>

          {/* Subtle connector lines */}
          <path
            d="M126 101H154"
            stroke="var(--primary)"
            strokeOpacity="0.3"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <path
            d="M230 92H244"
            stroke="var(--primary)"
            strokeOpacity="0.3"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
        </svg>

        <div className="space-y-2.5">
          <h2 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
            {t('login.showcase.heading')}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted-foreground">
            {t('login.showcase.desc')}
          </p>
        </div>
      </div>

      <div aria-hidden="true" className="h-5" />
    </aside>
  );
}
