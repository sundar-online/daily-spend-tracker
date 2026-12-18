import {
    LuActivity,
    LuArrowLeftRight,
    LuBanknote,
    LuBookOpen,
    LuBriefcase,
    LuBrush,
    LuBuilding2,
    LuBus,
    LuCar,
    LuClapperboard,
    LuCoffee,
    LuCoins,
    LuCreditCard,
    LuCupSoda,
    LuDumbbell,
    LuFootprints,
    LuGamepad,
    LuGift,
    LuGlobe,
    LuGraduationCap,
    LuHeart,
    LuHouse,
    LuLandmark,
    LuLightbulb,
    LuLock,
    LuMusic,
    LuPalette,
    LuPercent,
    LuPiggyBank,
    LuPizza,
    LuPlane,
    LuReceipt,
    LuRepeat,
    LuRotateCcw,
    LuScale,
    LuScissors,
    LuShield,
    LuShoppingBag,
    LuShirt,
    LuSmartphone,
    LuSparkles,
    LuTag,
    LuTarget,
    LuTent,
    LuTriangleAlert,
    LuUtensils,
    LuWallet,
    LuWrench,
    LuZap,
} from "react-icons/lu";

const LUCIDE_ICONS = {
    LuActivity,
    LuArrowLeftRight,
    LuBanknote,
    LuBookOpen,
    LuBriefcase,
    LuBrush,
    LuBuilding2,
    LuBus,
    LuCar,
    LuClapperboard,
    LuCoffee,
    LuCoins,
    LuCreditCard,
    LuCupSoda,
    LuDumbbell,
    LuFootprints,
    LuGamepad,
    LuGift,
    LuGlobe,
    LuGraduationCap,
    LuHeart,
    LuHouse,
    LuLandmark,
    LuLightbulb,
    LuLock,
    LuMusic,
    LuPalette,
    LuPercent,
    LuPiggyBank,
    LuPizza,
    LuPlane,
    LuReceipt,
    LuRepeat,
    LuRotateCcw,
    LuScale,
    LuScissors,
    LuShield,
    LuShoppingBag,
    LuShirt,
    LuSmartphone,
    LuSparkles,
    LuTag,
    LuTarget,
    LuTent,
    LuTriangleAlert,
    LuUtensils,
    LuWallet,
    LuWrench,
    LuZap,
};

const EMOJI_MAP = {
    "🍽️": "LuUtensils",
    "🚗": "LuCar",
    "📋": "LuReceipt",
    "🛍️": "LuShoppingBag",
    "💊": "LuHeart",
    "🎯": "LuPiggyBank",
    "💰": "LuWallet",
    "🏠": "LuHouse",
    "✈️": "LuPlane",
    "🎓": "LuGraduationCap",
    "🏥": "LuActivity",
    "🍔": "LuUtensils",
    "💳": "LuCreditCard",
    "🎬": "LuClapperboard",
    "🎮": "LuGamepad",
    "📚": "LuBookOpen",
    "💼": "LuBriefcase",
    "🎵": "LuMusic",
    "🏋️": "LuDumbbell",
    "☕": "LuCoffee",
    "🍕": "LuPizza",
    "🎁": "LuGift",
    "💡": "LuLightbulb",
    "📱": "LuSmartphone",
    "👕": "LuShirt",
    "🐾": "LuFootprints",
    "🔧": "LuWrench",
    "🌐": "LuGlobe",
    "🎨": "LuPalette",
    "🧹": "LuBrush",
    "🚌": "LuBus",
    "💇": "LuScissors",
    "🎪": "LuTent",
    "🧃": "LuCupSoda",
    "⚠️": "LuTriangleAlert",
    "🍽": "LuUtensils",
    "🛍": "LuShoppingBag",
};

export default function CategoryIcon({ icon, size = 20, style = {}, ...props }) {
    if (!icon) {
        return <LuCreditCard size={size} style={style} {...props} />;
    }

    let iconName = EMOJI_MAP[icon] || icon;
    if (iconName === "LuHome") iconName = "LuHouse";

    const directMatch = LUCIDE_ICONS[iconName];
    if (directMatch) {
        const IconComponent = directMatch;
        return <IconComponent size={size} style={style} {...props} />;
    }

    const parsedName = iconName.startsWith("Lu") ? iconName : `Lu${iconName}`;
    const prefixedMatch = LUCIDE_ICONS[parsedName];
    if (prefixedMatch) {
        const IconComponent = prefixedMatch;
        return <IconComponent size={size} style={style} {...props} />;
    }

    return (
        <span className="emoji-icon" style={{ fontSize: size - 2, lineHeight: 1, ...style }} {...props}>
            {icon}
        </span>
    );
}
