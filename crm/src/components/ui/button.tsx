import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border-2 border-transparent text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:border-dashed disabled:border-current disabled:bg-transparent disabled:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      // marca/README.md, "Botões": um principal por tela.
      variant: {
        default: "bg-verde-claro text-white hover:bg-verde",
        /** Principal sobre fundo verde: areia. */
        areia: "bg-areia text-verde-escuro hover:bg-white",
        outline:
          "border-foreground text-foreground hover:bg-foreground hover:text-areia aria-expanded:bg-foreground aria-expanded:text-areia",
        ghost: "text-foreground hover:bg-foreground hover:text-areia aria-expanded:bg-foreground aria-expanded:text-areia",
        link: "underline underline-offset-4",
      },
      size: {
        default: "h-11 gap-2 px-4",
        sm: "h-9 gap-1.5 px-3 pointer-coarse:h-11",
        icon: "size-11",
        "icon-sm": "size-9 pointer-coarse:size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
