import os

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://hwprice:hwprice2027@localhost:5433/hardware_price_hub")

# 採集間隔（秒）
REQUEST_DELAY_MIN = 1.0
REQUEST_DELAY_MAX = 3.0
RETRY_TIMES = 3
RETRY_BACKOFF = 2.0

# 筆數異常保護：骤減超過此比例不覆蓋
COUNT_DROP_THRESHOLD = 0.20

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"

# 品類 URL 對照（第一階段實測確認）
CATEGORY_URLS = {
    "coolpc": {
        "gpu": "https://www.coolpc.com.tw/evaluate.php",
        "cpu": "https://www.coolpc.com.tw/evaluate.php",
        "mb": "https://www.coolpc.com.tw/evaluate.php",
        "ram": "https://www.coolpc.com.tw/evaluate.php",
        "ssd": "https://www.coolpc.com.tw/evaluate.php",
    },
    "sinya": {
        "gpu": "https://www.sinya.com.tw/prod/list/2",
        "cpu": "https://www.sinya.com.tw/prod/list/1",
        "mb": "https://www.sinya.com.tw/prod/list/3",
        "ram": "https://www.sinya.com.tw/prod/list/4",
        "ssd": "https://www.sinya.com.tw/prod/list/5",
    },
    "isunfar": {
        "gpu": "https://www.isunfar.com.tw/product/productList.aspx?proBrCd=&proTypeCd=0201000000",
        "cpu": "https://www.isunfar.com.tw/product/productList.aspx?proBrCd=&proTypeCd=0201010000",
        "mb": "https://www.isunfar.com.tw/product/productList.aspx?proBrCd=&proTypeCd=0202000000",
        "ram": "https://www.isunfar.com.tw/product/productList.aspx?proBrCd=&proTypeCd=0203000000",
        "ssd": "https://www.isunfar.com.tw/product/productList.aspx?proBrCd=&proTypeCd=0204000000",
    },
}
