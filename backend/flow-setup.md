# Shopify Flow の設定（Scene T Studio → 受注管理シート）

Flow の「スプレッドシートに行を追加」は、カンマで列を分ける。値の中のカンマは全角「，」に置き換え、空の値は「-」で送る（スクリプト側で空として扱う）。

## ワークフロー1：注文を受注明細へ

- トリガー：注文作成（Order created）
- 条件：order / lineItems / product / tags に `scene-t-studio` を含むものが1つ以上ある
- アクション：For each（order.lineItems）→ スプレッドシートに行を追加
  - スプレッドシートのURL：受注管理シートのURL
  - タブ名：`受注明細`
  - 行の内容（1行で入れる）：

```liquid
{{ order.name }},{{ order.createdAt }},{{ order.legacyResourceId }},{{ order.shippingAddress.lastName | append: ' ' | append: order.shippingAddress.firstName | strip | default: '-' | replace: ',', '，' }},{{ order.email | default: '-' }},{{ order.shippingAddress.phone | default: '-' }},{{ order.shippingAddress.zip | default: '-' }},{{ order.shippingAddress.province | append: order.shippingAddress.city | append: order.shippingAddress.address1 | append: ' ' | append: order.shippingAddress.address2 | strip | default: '-' | replace: ',', '，' }},{{ order.shippingLine.title | default: '-' | replace: ',', '，' }},{{ order.note | strip_newlines | default: '-' | replace: ',', '，' }},{{ lineItemsForeachitem.title | replace: ',', '，' }},{{ lineItemsForeachitem.variantTitle | default: '-' | replace: ',', '，' }},{{ lineItemsForeachitem.sku | default: '-' }},{{ lineItemsForeachitem.quantity }},{{ lineItemsForeachitem.originalUnitPriceSet.shopMoney.amount }},{{ order.totalShippingPriceSet.shopMoney.amount }},{{ order.totalPriceSet.shopMoney.amount }},{{ lineItemsForeachitem.product.tags | join: ' ' | default: '-' }},{% for a in lineItemsForeachitem.customAttributes %}{% unless a.key == '_design' %}{{ a.key }}: {{ a.value | strip_newlines | replace: ',', '，' }} || {% endunless %}{% endfor %}-
```

## ワークフロー2：キャンセルをキャンセル記録へ

- トリガー：注文がキャンセルされた（Order cancelled）
- 条件：ワークフロー1と同じ
- アクション：スプレッドシートに行を追加
  - タブ名：`キャンセル記録`
  - 行の内容：

```liquid
{{ order.name }},{{ order.cancelledAt }},{{ order.cancelReason | default: '-' }},{{ order.legacyResourceId }}
```
