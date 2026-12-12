export type ArtPalette = readonly [lightness: number, saturation: number, warmth: number, contrast: number];

export const artTopics = {
  静物: ["静物", "瓶罐", "花瓶", "餐桌", "塞尚", "莫兰迪", "still life", "cézanne", "morandi"],
  花卉: ["花卉", "花朵", "花束", "向日葵", "鲜花", "花瓶", "flowers", "sunflower", "bouquet"],
  风景: ["风景", "山水", "田野", "森林", "树木", "乡野", "自然", "landscape", "forest", "countryside"],
  水景: ["海浪", "水面", "海边", "河流", "海洋", "海景", "湖泊", "波浪", "ocean", "river", "waves", "water"],
  人物: ["人物", "肖像", "自画像", "人体", "portrait", "figure"],
  光影: ["光影", "烛光", "逆光", "阴影", "暗部", "明暗", "低照度", "chiaroscuro", "shadow", "candle"],
  日常: ["日常", "室内", "家庭", "生活", "花园", "interior", "garden", "daily life"],
  动物: ["动物", "花鸟", "飞鸟", "鱼", "鱼群", "birds", "animal", "fish"],
  建筑: ["建筑", "街道", "都市", "教堂", "城市", "architecture", "city", "street"],
  摄影: ["摄影", "照片", "胶片", "银盐", "photography", "photograph", "darkroom"],
  水墨: ["水墨", "国画", "留白", "写意", "八大山人", "ink painting", "sumi"],
  版画: ["版画", "浮世绘", "木刻", "葛饰北斋", "printmaking", "woodcut", "woodblock", "hokusai"],
  雕塑: ["雕塑", "雕刻", "青铜", "罗丹", "sculpture", "bronze", "rodin"],
  笔触: ["笔触", "厚涂", "表现性", "梵高", "brushwork", "impasto", "van gogh"],
  构图: ["构图", "透视", "空间", "composition", "perspective"],
  动态: ["动态", "动作", "运动", "舞蹈", "芭蕾", "movement", "ballet", "dance"],
} as const;

export type ArtTopic = keyof typeof artTopics;

export const dailyArtImageSizes: Readonly<Record<number, readonly [width: number, height: number]>> = {
  191811: [490, 624], 267370: [600, 492], 282006: [600, 513], 285922: [600, 499],
  289174: [599, 501], 39540: [357, 624], 41491: [366, 625], 435809: [600, 442],
  435882: [600, 476], 435904: [599, 404], 436121: [600, 488], 436155: [599, 447],
  436524: [599, 423], 436535: [599, 477], 436839: [460, 624], 436965: [599, 377],
  437430: [494, 625], 437984: [496, 624], 45434: [600, 403], 45734: [299, 623],
};

type DailyArtwork = {
  id: number;
  title: string;
  artist: string;
  date: string;
  medium: string;
  topics: readonly ArtTopic[];
  palette: ArtPalette;
};

// 作品元数据与图像来自大都会艺术博物馆的开放馆藏。
export const dailyArtCatalog: readonly DailyArtwork[] = [
  { id: 435882, title: "苹果与报春花静物", artist: "保罗·塞尚", date: "约 1890 年", medium: "布面油画", topics: ["静物", "花卉", "构图"], palette: [0.45, 0.15, -0.08, 0.18] },
  { id: 436535, title: "有柏树的麦田", artist: "文森特·梵高", date: "1889 年", medium: "布面油画", topics: ["风景", "笔触", "动态"], palette: [0.44, 0.13, 0.04, 0.17] },
  { id: 45434, title: "神奈川冲浪里", artist: "葛饰北斋", date: "约 1830–1832 年", medium: "彩色木版画", topics: ["水景", "版画", "动态", "构图"], palette: [0.75, 0.12, 0.03, 0.19] },
  { id: 191811, title: "思想者", artist: "奥古斯特·罗丹", date: "约 1880 年塑造，约 1910 年铸造", medium: "青铜雕塑", topics: ["雕塑", "人物", "光影"], palette: [0.47, 0.01, 0.01, 0.18] },
  { id: 436121, title: "坐在花瓶旁的女人", artist: "埃德加·德加", date: "1865 年", medium: "布面油画", topics: ["人物", "花卉", "日常", "构图"], palette: [0.27, 0.11, 0.11, 0.12] },
  { id: 437984, title: "摇篮曲", artist: "文森特·梵高", date: "1889 年", medium: "布面油画", topics: ["人物", "日常", "笔触"], palette: [0.23, 0.17, 0.06, 0.10] },
  { id: 435809, title: "收割者", artist: "老彼得·勃鲁盖尔", date: "1565 年", medium: "橡木板油画", topics: ["风景", "日常", "构图"], palette: [0.44, 0.25, 0.25, 0.17] },
  { id: 437430, title: "在海边", artist: "奥古斯特·雷诺阿", date: "1883 年", medium: "布面油画", topics: ["人物", "水景", "风景"], palette: [0.36, 0.12, -0.03, 0.14] },
  { id: 436524, title: "向日葵", artist: "文森特·梵高", date: "1887 年", medium: "布面油画", topics: ["花卉", "静物", "笔触"], palette: [0.39, 0.23, 0.02, 0.09] },
  { id: 435904, title: "有头骨与羽毛笔的静物", artist: "彼得·克拉斯", date: "1628 年", medium: "木板油画", topics: ["静物", "光影", "构图"], palette: [0.18, 0.12, 0.12, 0.11] },
  { id: 436965, title: "莫奈一家在阿让特伊的花园", artist: "爱德华·马奈", date: "1874 年", medium: "布面油画", topics: ["日常", "风景", "人物"], palette: [0.32, 0.09, 0.02, 0.13] },
  { id: 436155, title: "舞台上的芭蕾排练", artist: "埃德加·德加", date: "约 1874 年", medium: "综合绘画材料", topics: ["动态", "人物", "构图"], palette: [0.36, 0.14, 0.14, 0.13] },
  { id: 436839, title: "忏悔的抹大拉", artist: "乔治·德·拉图尔", date: "约 1640 年", medium: "布面油画", topics: ["光影", "人物"], palette: [0.10, 0.09, 0.08, 0.11] },
  { id: 45734, title: "鹌鹑与小米", artist: "清原雪信", date: "17 世纪晚期", medium: "绢本设色", topics: ["动物", "水墨", "风景"], palette: [0.66, 0.31, 0.31, 0.08] },
  { id: 39540, title: "双鹰图", artist: "八大山人", date: "1702 年", medium: "纸本水墨", topics: ["动物", "水墨", "构图"], palette: [0.59, 0.14, 0.14, 0.12] },
  { id: 41491, title: "鱼石图", artist: "八大山人", date: "1699 年", medium: "纸本水墨", topics: ["动物", "水墨", "水景"], palette: [0.66, 0.14, 0.14, 0.12] },
  { id: 267370, title: "奥尔良大教堂", artist: "威廉·亨利·福克斯·塔尔博特", date: "1843 年", medium: "盐纸摄影", topics: ["摄影", "建筑", "光影"], palette: [0.48, 0.14, 0.14, 0.10] },
  { id: 282006, title: "鲁昂的塞纳河", artist: "威廉·亨利·福克斯·塔尔博特", date: "1843 年", medium: "盐纸摄影", topics: ["摄影", "水景", "建筑"], palette: [0.77, 0.09, 0.09, 0.19] },
  { id: 285922, title: "野茴香", artist: "威廉·亨利·福克斯·塔尔博特", date: "1841–1842 年", medium: "盐纸摄影", topics: ["摄影", "花卉", "光影"], palette: [0.38, 0.06, 0.06, 0.11] },
  { id: 289174, title: "玻璃器物", artist: "威廉·亨利·福克斯·塔尔博特", date: "1844 年 6 月之前", medium: "盐纸摄影", topics: ["摄影", "静物", "光影"], palette: [0.56, 0.20, 0.20, 0.09] },
];

export const artMaxims = [
  "看见光，也要看见光落下之后留下的安静。",
  "换一个角度，同一件寻常事物就有了另一种形状。",
  "留白让画面里的事物有了呼吸的地方。",
  "先看颜色怎样彼此改变，再给颜色命名。",
  "一幅画不必把所见说完，可以把一部分交给观看的人。",
  "笔触记录的不只是形状，还有手停留的时间。",
  "试着看物体之间的空隙，它们也有自己的轮廓。",
  "画面的安静，有时来自几处恰到好处的不平衡。",
  "重复一个题材，才会看见每一次观看有什么不同。",
  "记下今天真正打动你的细节，别急着解释它。",
  "一处明亮能改变整幅画，也能改变我们观看的先后。",
] as const;
