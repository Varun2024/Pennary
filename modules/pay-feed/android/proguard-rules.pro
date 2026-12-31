# PDFBox refers to an optional JPEG 2000 decoder that is not bundled. Statements are read for
# their text only, so the missing decoder is never reached.
-dontwarn com.gemalto.jp2.**
# PDFBox creates its password handlers by reflection, which the shrinker cannot see.
-keep class com.tom_roush.pdfbox.** { *; }
