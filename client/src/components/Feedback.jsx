import {
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

export function Loading({
  message = 'Loading...',
}) {
  return (
    <div className="feedback">
      <LoaderCircle
        size={25}
        className="animate-spin text-violet-400"
      />

      <p>{message}</p>
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="error-box">
      <AlertCircle size={18} />

      <div className="flex-1">
        <p>
          {error?.message ||
            'Something went wrong'}
        </p>

        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-2 underline"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
}) {
  return (
    <div className="feedback">
      {Icon && (
        <Icon size={32} className="text-slate-500" />
      )}

      <h3 className="font-medium text-white">
        {title}
      </h3>

      <p className="text-sm">
        {description}
      </p>
    </div>
  )
}