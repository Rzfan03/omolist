# OMO ships without minification in 1.0.0. Rules below keep Media3 and Room reflective
# entry points safe if shrinking is turned on in a future release.
-keep class androidx.media3.session.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keepclassmembers class * extends androidx.room.RoomDatabase {
    abstract * Dao();
}
-keepclassmembers class com.omo.music.domain.model.** {
    *** Companion;
}
-keepclasseswithmembers class com.omo.music.domain.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
