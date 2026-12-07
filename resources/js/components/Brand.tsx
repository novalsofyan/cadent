import logo from '../../images/cadent/cadent-logo-black-text-1024x1024.png';
import mark from '../../images/cadent/cadent-mark-green-1024x1024.png';
import { cn } from './ui';

/**
 * The source artwork is a square canvas with the actual logo centred inside a
 * much narrower band. Clip the canvas so the logo keeps its real proportions
 * at any width.
 */
export function BrandMark({ className }: { className?: string }) {
    return (
        <span className={cn('relative block aspect-[780/713] overflow-hidden', className)}>
            <img
                src={mark}
                alt=""
                aria-hidden
                className="absolute top-1/2 left-[-15.897%] w-[131.28%] max-w-none -translate-y-1/2"
            />
        </span>
    );
}

export function BrandWordmark({ className }: { className?: string }) {
    return (
        <span className={cn('relative block aspect-[875/217] overflow-hidden', className)}>
            <img
                src={logo}
                alt="Cadent"
                className="absolute top-1/2 left-[-8.457%] w-[117.03%] max-w-none -translate-y-1/2"
            />
        </span>
    );
}
