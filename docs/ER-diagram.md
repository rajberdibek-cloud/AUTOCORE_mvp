# AUTOCORE — деректер қоры (ER-диаграмма) және жұмыс процесі

> GitHub, VS Code (Markdown Preview Mermaid) немесе https://mermaid.live арқылы көруге болады.

## ER-диаграмма

```mermaid
erDiagram
    users ||--o{ cars : "иеленеді"
    users ||--o{ work_orders : "клиент"
    users |o--o{ work_orders : "қабылдаушы"
    users |o--o{ work_orders : "механик"
    cars ||--o{ work_orders : "жөнделеді"
    work_orders ||--o{ work_order_services : "жұмыстар"
    services ||--o{ work_order_services : ""
    work_orders ||--o{ work_order_parts : "бөлшектер"
    spare_parts ||--o{ work_order_parts : ""
    work_orders ||--o{ status_logs : "тарих"
    work_orders ||--o| invoices : "шот"
    work_orders ||--o| reviews : "пікір"
    spare_parts ||--o{ stock_movements : "қозғалыс"
    work_orders |o--o{ stock_movements : ""
    users ||--o{ client_notes : "CRM жазбалары"

    users {
        int id PK
        string fullName
        string email UK
        string phone
        string passwordHash
        enum role "CLIENT | RECEIVER | MECHANIC | ADMIN"
        bool isActive
        string_array specialties "механик мамандықтары"
        int_array workDays "жұмыс күндері" 
    }
    cars {
        int id PK
        int ownerId FK
        string brand
        string model
        int year
        string vin
        string plateNumber UK
        enum bodyType "SEDAN | CROSSOVER | SUV ..."
        int mileage
    }
    services {
        int id PK
        string name
        string category
        string specialty "қай маман орындайды"
        decimal price
        int durationMin
        bool isActive
    }
    spare_parts {
        int id PK
        string sku UK
        string name
        string category
        string carBrands
        decimal price
        int stockQty
        int minQty
    }
    work_orders {
        int id PK
        string trackingCode UK
        int carId FK
        int clientId FK
        int receiverId FK
        int mechanicId FK
        int bay "бокс 1..6"
        enum status
        datetime scheduledAt
        int slots "неше сағат алады"
        enum approval "PENDING | APPROVED | REJECTED"
        decimal laborTotal
        decimal partsTotal
        decimal total
    }
    work_order_services {
        int id PK
        int workOrderId FK
        int serviceId FK
        int quantity
        decimal price
        bool isDone
    }
    work_order_parts {
        int id PK
        int workOrderId FK
        int sparePartId FK
        int quantity
        decimal price
        bool writtenOff
    }
    status_logs {
        int id PK
        int workOrderId FK
        enum status
        string comment
        int changedById FK
        datetime createdAt
    }
    invoices {
        int id PK
        string number UK
        int workOrderId FK
        decimal total
        enum status "UNPAID | PAID"
        enum paymentMethod
    }
    reviews {
        int id PK
        int workOrderId FK
        int clientId FK
        int rating "1..5"
        string text
    }
    stock_movements {
        int id PK
        int sparePartId FK
        enum type "IN | OUT | RETURN"
        int quantity
        int workOrderId FK
    }
    client_notes {
        int id PK
        int clientId FK
        int authorId FK
        string text
    }
```

## Наряд статустары (жұмыс процесі)

```mermaid
stateDiagram-v2
    [*] --> BOOKED: Клиент онлайн жазылды (күнтізбе, бос слот)
    BOOKED --> BOOKED: Басқа уақытқа ауыстыру
    BOOKED --> DIAGNOSING: Қабылдаушы көлікті қабылдап, механик тағайындады
    DIAGNOSING --> ESTIMATED: Смета бекітілді (approval = PENDING)
    ESTIMATED --> ESTIMATED: Клиент мақұлдады / бас тартты
    ESTIMATED --> IN_PROGRESS: Тек approval = APPROVED болғанда · бөлшектер қоймадан есептен шығарылады
    IN_PROGRESS --> COMPLETED: Барлық жұмыс орындалды
    COMPLETED --> CLOSED: Шот төленді
    CLOSED --> [*]: Клиент пікір қалдырады
    BOOKED --> CANCELLED: Клиент / қызметкер болдырмады
    DIAGNOSING --> CANCELLED
    ESTIMATED --> CANCELLED
    IN_PROGRESS --> CANCELLED: Қызметкер · бөлшектер қоймаға қайтарылады
```

## Жазылу ережелері

- Жұмыс уақыты 09:00–18:00, слот — 1 сағат, бір уақытта **6 бокс**, жексенбі — демалыс.
- Қабылдау кезінде жүйе механикті ұсынады: мамандығы (қызметтердің `specialty`), кузов түрі (SUV/пикап → внедорожник маманы), қазіргі жүктемесі және жұмыс күні бойынша. Дайын көлік тұраққа шығарылады — бокс босайды.
- Жазылу таңдалған қызметтердің ұзақтығы бойынша қатарынан бірнеше сағат алады (мысалы, ГРМ белдігі ~3 сағат).
- Сервер транзакция ішінде күнді құлыптап (`pg_advisory_xact_lock`) әр сағаттағы бос орынды тексереді — қос жазылу мүмкін емес.
- Бір көлікке бір уақытта бір ғана белсенді жазылу.
